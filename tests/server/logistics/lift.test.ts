import { expect, test } from "bun:test";
import type { BuildSystem } from "../../../src/server/machines/BuildSystem";
import type { SavedStructure } from "../../../src/server/structures/StructureSystem";
import { portKindOf } from "../../../src/shared/data/ports";
import type { ServerMsg } from "../../../src/shared/net/protocol";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";

const HALF_PI = Math.PI / 2;
const world = new WorldGen(5); // buildRig's world
let hi = Number.NEGATIVE_INFINITY;
for (let x = -6; x <= 6; x += 1) for (let z = -14; z <= 14; z += 1) hi = Math.max(hi, world.height(x, z));
/** The ground floor's slab top, and the second floor's, 4 m up (on walls, as players build it). */
const H = Math.ceil(hi) + 1;
const UP = H + 4;
const run = (build: BuildSystem, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 20); i++) build.tick(0.05);
};
const why = (sent: ServerMsg[]) => sent.flatMap((m) => (m.t === "built" || m.t === "belted" ? [m.reason ?? "ok"] : []));

/**
 * Foundations along Z at H (z -8 and 0) and one at UP (z 8), then built on them: a storage downstairs (z -10), a
 * lift at the origin between floors, and a storage upstairs (z 10); the storages face the lift (`down`: the other
 * way round, with the lift reversed so items come down).
 */
function floors(down: boolean) {
  const rig = buildRig({ storage: 2, lift: 1, belt: 30 });
  const { build, p, sent } = rig;
  const rows: SavedStructure[] = [-8, 0].map((z, i) => [i + 1, "foundation", 0, H, z, 0]);
  build.structures.load([...rows, [3, "foundation", 0, UP, 8, 0]], 4);
  const turn = down ? HALF_PI : -HALF_PI; // outputs (or inputs) toward the lift
  build.handle(p, { t: "build", item: "storage", x: 0, z: -10, rot: turn, y: H });
  build.handle(p, { t: "build", item: "lift", x: 0, z: 0, rot: 0, y: H, reversed: down });
  build.handle(p, { t: "build", item: "storage", x: 0, z: 10, rot: turn, y: UP });
  expect(why(sent)).toEqual(["ok", "ok", "ok"]);
  const [low, lift, high] = [...build.machines.all.values()];
  return { ...rig, low: low!, lift: lift!, high: high! };
}

test("a lift carries items from a storage on the ground floor up to one on the second floor, 4 m above", () => {
  const { build, p, sent, low, lift, high } = floors(false);
  expect([low.y, lift.y, high.y, lift.reversed]).toEqual([H, H, UP, undefined]);
  build.handle(p, { t: "belt", a: low.id, aPort: 1, b: lift.id, bPort: 0 });
  build.handle(p, { t: "belt", a: lift.id, aPort: 1, b: high.id, bPort: 0 });
  expect(why(sent).slice(3)).toEqual(["ok", "ok"]);
  low.items = { coal: 12 };
  run(build, 30);
  expect([low.items, high.items]).toEqual([{}, { coal: 12 }]);
});

test("reversed, it takes items in at the top and brings them down; it can only be turned with no belt on it", () => {
  const { build, p, sent, low, lift, high } = floors(true);
  expect([lift.reversed, portKindOf(lift, 0), portKindOf(lift, 1)]).toEqual([true, "out", "in"]);
  build.handle(p, { t: "belt", a: low.id, aPort: 1, b: lift.id, bPort: 0 });
  expect(why(sent).at(-1)).toBe("Une una salida con una entrada");
  build.handle(p, { t: "belt", a: high.id, aPort: 1, b: lift.id, bPort: 1 });
  build.handle(p, { t: "belt", a: lift.id, aPort: 0, b: low.id, bPort: 0 });
  expect(why(sent).slice(-2)).toEqual(["ok", "ok"]);
  high.items = { ferrite_ingot: 9 };
  run(build, 30);
  expect([high.items, low.items]).toEqual([{}, { ferrite_ingot: 9 }]);
  build.handle(p, { t: "machine", id: lift.id, op: "reverse" });
  expect([lift.reversed, why(sent).at(-1)]).toEqual([
    true,
    "Quita antes sus cintas: se tendieron para el otro sentido",
  ]);
  for (const b of [...build.belts.all.values()]) build.handle(p, { t: "unbelt", belt: b.id });
  build.handle(p, { t: "machine", id: lift.id, op: "reverse" });
  expect(lift.reversed).toBe(false);
});
