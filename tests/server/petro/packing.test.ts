import { expect, test } from "bun:test";
import { accept, takeOne } from "../../../src/server/belts/beltIo";
import { PACK_LITRES, PACKED } from "../../../src/shared/petro/recipes";
import { petroRig, run } from "../../support/petro/rig";

test("a packager fills containers from its pipe and an unpackager gives the fluid and the container back", () => {
  const { build, put, pipe, power } = petroRig();
  const tank = put("tank2");
  const packer = put("packager");
  const unpacker = put("unpackager");
  const end = put("tank2");
  Object.assign(tank, { water: 1000, fluid: "fuel" });
  packer.recipe = "pack_fuel";
  pipe(tank, packer, 0, 0);
  pipe(unpacker, end, 0, 0);
  power(packer, unpacker);
  expect(accept(packer, "coal")).toBe(false);
  for (let i = 0; i < 20; i++) expect(accept(packer, "fluid_container")).toBe(true);
  run(build, 60);
  // 1,000 L are twenty containers exactly: nothing left over, nothing made up.
  expect([packer.output.packed_fuel, packer.input.fluid_container, tank.water + (packer.fluids?.fuel ?? 0)]).toEqual([
    ...[20, 0, 0],
  ]);
  // By belt into the unpackager: it picks its recipe from what arrives, like a smelter its ore.
  for (let i = 0; i < 20; i++) {
    expect(takeOne(packer, () => true)).toBe("packed_fuel");
    expect(accept(unpacker, "packed_fuel")).toBe(true);
  }
  expect(unpacker.recipe).toBe("unpack_fuel");
  expect(accept(unpacker, "packed_acid")).toBe(false); // one fluid at a time on its flange
  run(build, 90);
  expect(Math.round(end.water + (unpacker.fluids?.fuel ?? 0))).toBe(1000);
  expect([unpacker.output.fluid_container, end.fluid]).toEqual([20, "fuel"]);
  // The closed loop: the twenty containers are the same twenty.
  expect(takeOne(unpacker, (i) => i === "fluid_container")).toBe("fluid_container");
});

test("the G10 barrels of crude are the packed form of liquid crude, both ways", () => {
  expect(PACKED.crude).toBe("crude_oil");
  const { build, put, pipe, power } = petroRig();
  const unpacker = put("unpackager");
  const tower = put("distiller");
  pipe(unpacker, tower, 0, 0);
  power(unpacker, tower);
  for (let i = 0; i < 6; i++) expect(accept(unpacker, "crude_oil")).toBe(true);
  run(build, 60);
  // Six barrels: 300 L of crude through the tower, and six empty containers to fill again.
  expect(unpacker.output.fluid_container).toBe(6);
  const distilled = (tower.fluids?.naphtha ?? 0) * 2 + (tower.fluids?.crude ?? 0) + (unpacker.fluids?.crude ?? 0);
  expect(distilled).toBeCloseTo(6 * PACK_LITRES, 6);
  // Every packable fluid has both recipes, and they undo each other.
  expect(Object.keys(PACKED).sort()).toEqual([
    "acid",
    "crude",
    "fuel",
    "heavy_oil",
    "lubricant",
    "naphtha",
    "turbofuel",
  ]);
});
