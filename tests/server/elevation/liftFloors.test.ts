import { expect, test } from "bun:test";
import type { SavedStructure } from "../../../src/server/structures/StructureSystem";
import { holdOf, machinePorts } from "../../../src/shared/data/ports";
import type { ServerMsg } from "../../../src/shared/net/protocol";
import { portEnd } from "../../../src/shared/rules/belts";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";

const HALF_PI = Math.PI / 2;
const world = new WorldGen(5); // buildRig's world
let hi = Number.NEGATIVE_INFINITY;
for (let x = -6; x <= 6; x += 1) for (let z = -14; z <= 14; z += 1) hi = Math.max(hi, world.height(x, z));
/** The ground floor's slab top. */
const H = Math.ceil(hi) + 1;
const why = (sent: ServerMsg[]) => sent.flatMap((m) => (m.t === "built" || m.t === "belted" ? [m.reason ?? "ok"] : []));

test("a lift of 1 to 4 floors has its top mouth at 0.9 + 4 × floors (4.9, 8.9, 12.9, 16.9 m) and holds 2 a floor", () => {
  for (const floors of [1, 2, 3, 4] as const) {
    const ports = machinePorts({ type: "lift", floors });
    expect(ports.map((q) => q.y)).toEqual([0.9, 0.9 + 4 * floors]);
    expect(holdOf({ type: "lift", floors })).toBe(2 * floors);
  }
  expect(machinePorts({ type: "lift", floors: 9 })[1]?.y).toBe(16.9); // never more than 4
  expect(machinePorts({ type: "lift" })[1]?.y).toBe(4.9); // saved before v17
  const { build, p, sent } = buildRig({ lift: 3 });
  p.state.y = H;
  build.structures.load([[1, "foundation", 0, H, 0, 0]], 2);
  for (const [i, floors] of [1, 3, 7].entries())
    build.handle(p, { t: "build", item: "lift", x: -3 + i * 3, z: 0, rot: 0, y: H, floors });
  expect(why(sent)).toEqual(["ok", "ok", "ok"]);
  const lifts = [...build.machines.all.values()];
  expect(lifts.map((m) => m.floors)).toEqual([undefined, 3, 4]);
  expect(lifts.map((m) => (portEnd(m, 1, world)?.y ?? 0) - H)).toEqual([4.9, 12.9, 16.9]);
});

/** A storage on the ground floor (z -10) belted into a lift of `floors` at the origin, up to a storage on a slab level with its top mouth. */
function tower(floors: 2 | 3) {
  const up = H + 4 * floors;
  const rig = buildRig({ storage: 2, lift: 1, belt: 30 });
  const { build, p, sent } = rig;
  p.state.y = H;
  const slabs: SavedStructure[] = [-8, 0].map((z, i) => [i + 1, "foundation", 0, H, z, 0]);
  build.structures.load([...slabs, [3, "foundation", 0, up, 8, 0]], 4);
  build.handle(p, { t: "build", item: "storage", x: 0, z: -10, rot: -HALF_PI, y: H });
  build.handle(p, { t: "build", item: "lift", x: 0, z: 0, rot: 0, y: H, floors });
  build.handle(p, { t: "build", item: "storage", x: 0, z: 10, rot: -HALF_PI, y: up });
  const [low, lift, high] = [...build.machines.all.values()];
  build.handle(p, { t: "belt", a: low!.id, aPort: 1, b: lift!.id, bPort: 0 });
  build.handle(p, { t: "belt", a: lift!.id, aPort: 1, b: high!.id, bPort: 0 });
  expect(why(sent)).toEqual(Array(5).fill("ok"));
  return { build, low: low!, lift: lift!, high: high! };
}

for (const floors of [2, 3] as const)
  test(`a ${floors}-floor lift carries items ${4 * floors} m up without holding them back`, () => {
    const { build, low, lift, high } = tower(floors);
    expect([lift.floors, (high.y ?? 0) - (lift.y ?? 0)]).toEqual([floors, 4 * floors]);
    const top = [...build.belts.all.values()][1]!;
    expect(top.length).toBeLessThan(12); // level with the top mouth: a short, flat belt
    low.items = { coal: 16 };
    for (let i = 0; i < 30 * 20; i++) build.tick(0.05);
    expect([low.items, high.items]).toEqual([{}, { coal: 16 }]);
  });
