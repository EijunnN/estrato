import { expect, test } from "bun:test";
import type { Blueprint } from "../../../src/shared/blueprints/blueprint";
import { planStamp } from "../../../src/shared/blueprints/plan";
import { freshTech } from "../../../src/shared/data/tech";
import { roomSeed } from "../../../src/shared/util/math";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { block } from "./module";

const world = new WorldGen(roomSeed("forge-g1"));
const deck = { id: 101, type: "foundation" as const, x: -40, y: 3, z: -64, rot: 0 };
const site = {
  world,
  from: deck,
  inventory: { foundation: 1, wall: 1 },
  structures: [deck],
  machines: [],
  felled: () => true,
  tech: freshTech(true),
};
const slab: Blueprint = {
  ...block,
  machines: [],
  belts: [],
  pipes: [],
  cables: [],
  structures: [{ type: "foundation", dx: 0, dy: 0, dz: 0, rot: 0 }],
};
test("floor offset starts at the neighboring deck, unsupported floor stays red", () => {
  const a = { x: -40, y: 1, z: -72, rot: 1 };
  expect(planStamp(slab, a, site).y).toBe(3);
  const raised = planStamp(slab, a, site, 1);
  expect(raised.y).toBe(7);
  expect(raised.reason).toContain("apoyo");
  const wall = { ...deck, id: 102, type: "wall" as const, z: -68 };
  const supported = { ...site, structures: [deck, wall] };
  const upper = planStamp(slab, a, supported, 1);
  expect(upper.reason).toBeUndefined();
  expect(upper.y).toBe(7);
  expect(planStamp(slab, upper.request, supported).structures).toEqual(upper.structures);
});
test("wall-only module uses the edge of the nearest foundation", () => {
  const wall = planStamp(
    { ...slab, structures: [{ ...slab.structures[0]!, type: "wall" }] },
    { ...deck, z: -67.8 },
    site,
  );
  expect(wall.reason).toBeUndefined();
  expect(wall.structures[0]?.z).toBe(-68);
});
