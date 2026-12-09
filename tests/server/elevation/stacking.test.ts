import { expect, test } from "bun:test";
import type { SavedStructure } from "../../../src/server/structures/StructureSystem";
import type { ServerMsg } from "../../../src/shared/net/protocol";
import { straightPath } from "../../../src/shared/routing/straightPath";
import { beltPath, type PortEnd } from "../../../src/shared/rules/beltCurve";
import { pipePath } from "../../../src/shared/rules/pipes";
import { STACK } from "../../../src/shared/stacking/stacks";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";

const world = new WorldGen(5); // buildRig's world
let hi = Number.NEGATIVE_INFINITY;
for (let x = -26; x <= 26; x += 1) for (let z = -26; z <= 26; z += 1) hi = Math.max(hi, world.height(x, z));
/** The column's slab top, above all the ground around. */
const H = Math.ceil(hi) + 1;
/** Six storages west of the column, each on a slab 2 m above the last, so every level's belt runs flat. */
const ROWS = [-4, -12, 4, -20, 12, 20];
const why = (sent: ServerMsg[]) =>
  sent.flatMap((m) => (m.t === "built" || m.t === "belted" || m.t === "piped" ? [m.reason ?? "ok"] : []));

/** The slabs, the six storages (and a seventh east of the column, 12 m up), and a support at the origin. */
function highway() {
  const rig = buildRig({ storage: 7, belt: 300 });
  const { build, p, sent } = rig;
  p.state.y = H;
  const slabs: SavedStructure[] = ROWS.map((z, k) => [k + 2, "foundation", -20, H + 2 * k, z, 0]);
  build.structures.load([[1, "foundation", 0, H, 0, 0], ...slabs, [9, "foundation", 20, H + 12, 0, 0]], 10);
  const put = (x: number, z: number, rot: number, y: number) => {
    Object.assign(p.state, { x: x / 2, z: z / 2 }); // within reach
    build.handle(p, { t: "build", item: "storage", x, z, rot, y });
  };
  for (const [k, z] of ROWS.entries()) put(-20, z, 0, H + 2 * k);
  put(20, 0, Math.PI, H + 12);
  Object.assign(p.state, { x: 0, z: 0 });
  expect(why(sent)).toEqual(Array(7).fill("ok"));
  const sources = [...build.machines.all.values()];
  build.handle(p, { t: "beltSupport", from: sources[0]!.id, fromPort: 1, x: 0, z: 0 });
  expect(why(sent).at(-1)).toBe("ok");
  const base = [...build.machines.all.values()].at(-1)!;
  return { ...rig, sources, base };
}

const supports = (r: ReturnType<typeof highway>) =>
  [...r.build.machines.all.values()].filter((m) => m.type === "support");

test("belt supports stack in 2 m steps on the same spot and turn, up to 6 levels (+10 m)", () => {
  const r = highway();
  const { build, p, sent, sources, base } = r;
  for (const s of sources.slice(1, 6))
    build.handle(p, { t: "beltSupport", from: s.id, fromPort: 1, x: 0, z: 0, on: base.id });
  expect(why(sent).slice(-5)).toEqual(Array(5).fill("ok"));
  const col = supports(r);
  expect(col.map((m) => (m.y ?? 0) - H)).toEqual([0, 2, 4, 6, 8, 10]);
  expect(col.every((m) => m.x === base.x && m.z === base.z && m.rot === base.rot)).toBe(true);
  expect(col).toHaveLength(STACK.LEVELS);
  // Every level's belt arrives level with its storage, 2 m above the one below.
  const ends = [...build.belts.all.values()].map((b) => b.to);
  expect(ends).toEqual(col.map((m) => m.id));
  build.handle(p, { t: "beltSupport", from: sources[6]!.id, fromPort: 1, x: 0, z: 0, on: col[2]!.id });
  expect(why(sent).at(-1)).toBe("Máximo 6 niveles (+10 m)");
  expect(supports(r)).toHaveLength(6);
});

test("a support with another on it cannot be dismantled or left behind; the top one can", () => {
  const r = highway();
  const { build, p, sent, sources, base } = r;
  build.handle(p, { t: "beltSupport", from: sources[1]!.id, fromPort: 1, x: 0, z: 0, on: base.id });
  const top = supports(r)[1]!;
  build.handle(p, { t: "machine", id: base.id, op: "dismantle" });
  expect(why(sent).at(-1)).toBe("Quita antes el soporte de encima");
  // Taking up the belt that ends on the bottom support leaves it standing (it carries the other).
  const into = [...build.belts.all.values()].find((b) => b.to === base.id)!;
  build.handle(p, { t: "unbelt", belt: into.id });
  expect(supports(r).map((m) => m.id)).toEqual([base.id, top.id]);
  build.handle(p, { t: "machine", id: top.id, op: "dismantle" });
  build.handle(p, { t: "machine", id: base.id, op: "dismantle" });
  expect(supports(r)).toEqual([]);
});

test("a free support goes up 0..10 m with its rise; another kind or a rise past 10 m is refused", () => {
  const r = highway();
  const { build, p, sent, sources } = r;
  build.handle(p, { t: "beltSupport", from: sources[2]!.id, fromPort: 1, x: 0, z: 8, rise: 4.3 });
  expect(why(sent).at(-1)).toBe("ok");
  expect(supports(r).at(-1)?.y).toBe(world.height(0, 8) + 4);
  build.handle(p, { t: "beltSupport", from: sources[3]!.id, fromPort: 1, x: 0, z: -8, rise: 40 });
  expect(supports(r).at(-1)?.y).toBe(world.height(0, -8) + 10); // clamped
  build.handle(p, { t: "pipeSupport", from: sources[4]!.id, x: 0, z: 0, on: r.base.id });
  expect(why(sent).at(-1)).toBe("Apila sobre un soporte de tubería");
});

test("belts and pipes between raised supports run through the air, never down to the ground", () => {
  const g = Math.max(world.height(0, 0), world.height(20, 6));
  const a: PortEnd = { x: 0, y: g + 8.9, z: 0, dx: 1, dz: 0 };
  const b: PortEnd = { x: 20, y: g + 6.9, z: 6, dx: -1, dz: 0 };
  for (const path of [beltPath(a, b, world), straightPath(a, { ...b, z: 0 }, world)]) {
    expect(path).not.toBeNull();
    const ys = path!.points.map((q) => q.y);
    expect(Math.min(...ys)).toBeGreaterThan(g + 6.9 - 1e-6);
    expect(Math.max(...ys)).toBeLessThan(g + 8.9 + 1e-6);
  }
  const s = (id: number, x: number, z: number, rise: number) =>
    ({ id, type: "pipe_support", x, z, rot: 0, y: world.height(x, z) + rise }) as const;
  const pipe = pipePath(s(1, 0, 0, 10), s(2, 24, 4, 8), world)!;
  expect(Math.min(...pipe.points.map((q) => q.y))).toBeGreaterThan(Math.min(world.height(24, 4) + 8, g + 8));
});
