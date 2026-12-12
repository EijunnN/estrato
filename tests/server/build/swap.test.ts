import { expect, test } from "bun:test";
import { buildRig } from "../../support/buildRig";

test("a supported roof survives two exchanges with the same wall id", () => {
  const { build, p } = buildRig({ window_wall: 1, belt_wall: 1, foundation: 1 });
  const wall = { id: 1, type: "wall" as const, x: 0, y: 3, z: 4, rot: 0 };
  build.structures.insert(wall);
  build.structures.insert({ ...wall, id: 2, type: "roof", y: 7, z: 0 });
  for (const type of ["window_wall", "belt_wall", "foundation"] as const)
    build.handle(p, { t: "structure_swap", id: 1, type });
  expect(build.structures.all.get(1)).toEqual({ ...wall, type: "belt_wall" });
  expect(build.structures.all.get(2)?.y).toBe(7);
  expect(p.inventory).toEqual({ wall: 1, window_wall: 1, belt_wall: 0, foundation: 1 });
});

test("reject an incompatible or full exchange and allow a roof upgrade", () => {
  const { build, p } = buildRig({ wall: 1, roof: 999, skylight_roof: 1 });
  const roof = { id: 1, type: "roof" as const, x: 0, y: 7, z: 0, rot: Math.PI / 2 };
  build.structures.insert(roof);
  for (const type of ["wall", "skylight_roof"] as const) build.handle(p, { t: "structure_swap", id: 1, type });
  expect(build.structures.all.get(1)).toEqual(roof);
  expect(p.inventory).toEqual({ wall: 1, roof: 999, skylight_roof: 1 });
  p.inventory.roof = 998;
  build.handle(p, { t: "structure_swap", id: 1, type: "skylight_roof" });
  expect(build.structures.all.get(1)).toEqual({ ...roof, type: "skylight_roof" });
  expect(p.inventory).toEqual({ wall: 1, roof: 999, skylight_roof: 0 });
});
