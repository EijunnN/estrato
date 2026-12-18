import { expect, test } from "bun:test";
import { pieceTop } from "../../../src/shared/data/structures";
import { rowAims } from "../../../src/shared/structures/zoop";
import { buildRig } from "../../support/buildRig";

for (const type of ["foundation", "roof", "skylight_roof", "walkway", "grav_foundation"] as const) {
  test(`stairs hang from a ${type} and cannot lose the only landing`, () => {
    const { build, p } = buildRig({ stairs: 1 });
    const s = build.structures;
    s.load([[1, type, 0, 10, 0, 0]], 2);
    expect(s.build(p, "stairs", 0, 6, 8, Math.PI, true)).toBeNull();
    const stairs = s.all.get(2)!;
    expect(pieceTop(stairs, 0, 4, 0.01)).toBeCloseTo(10);
    expect(pieceTop(stairs, 0, 12, 0.01)).toBeCloseTo(6);
    expect(p.inventory.stairs).toBe(0);
    expect(s.dismantle(p, 1)).not.toBeNull();
    expect(s.dismantle(p, 2)).toBeNull();
    expect(p.inventory.stairs).toBe(1);
  });
}
test("a descending row can be dismantled from the free end but cannot support itself", () => {
  const { build, p } = buildRig({ stairs: 2 });
  const s = build.structures;
  s.load([[1, "foundation", 0, 12, -8, 0]], 2);
  const aims = rowAims("stairs", { x: 0, z: 0, y: 8, rot: Math.PI }, { x: 0, y: 4, z: 8 }, false);
  expect(s.buildRow(p, "stairs", aims)).toBeNull();
  expect(s.list().map((a) => a.y)).toEqual([12, 8, 4]);
  expect(s.dismantle(p, 1)).not.toBeNull();
  expect(s.dismantle(p, 2)).not.toBeNull();
  expect(s.dismantle(p, 3)).toBeNull();
  expect(s.dismantle(p, 2)).toBeNull();
});
test("either landing alone supports a connected flight", () => {
  const { build, p } = buildRig();
  const s = build.structures;
  s.load(
    [
      [1, "foundation", 0, 12, 0, 0],
      [2, "stairs", 0, 8, 8, 2],
      [3, "foundation", 0, 8, 16, 0],
    ],
    4,
  );
  expect(s.dismantle(p, 1)).toBeNull();
  expect(s.dismantle(p, 3)).not.toBeNull();
});
