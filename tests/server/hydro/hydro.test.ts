import { expect, test } from "bun:test";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { shortage } from "../../../src/shared/control/status";
import { WORLD } from "../../../src/shared/data/constants";
import { RECIPE_BY_ID } from "../../../src/shared/data/recipes";
import { fitsHydro, tide } from "../../../src/shared/hydro/tide";
import { isGenerator, networkStats } from "../../../src/shared/rules/network";
import { checkPlacement } from "../../../src/shared/rules/placement";
import { WorldGen } from "../../../src/shared/world/worldgen";

test("tide has two daily peaks, also at night, without a clock discontinuity", () => {
  expect([0, 0.25, 0.5, 0.75, 1].map(tide)).toEqual([1, 0.5, 1, 0.5, 1]);
  expect(RECIPE_BY_ID.get("hydro")?.tech).toBe("solar_power");
});

test("tidal current starts a pump at night, displaces fuel and charges batteries", () => {
  let day = 0.75;
  const sim = new MachineSim(
    () => 0,
    undefined,
    () => day,
  );
  const add = (type: Parameters<MachineSim["add"]>[0]) => sim.add(type, 0, 0, 0, 0, null);
  const plant = add("hydro"),
    solar = add("solar"),
    burner = add("generator"),
    pump = add("pump");
  burner.fuel.coal = 1;
  for (const m of [solar, burner, pump]) sim.addCable(plant.id, m.id, 1);
  sim.tick(1);
  expect(pump.water).toBeCloseTo(2);
  expect(plant.flow).toBe(180);
  expect(networkStats([plant]).usedKW).toBe(45);
  expect(plant.working).toBeTrue();
  expect(isGenerator(plant)).toBeFalse();
  expect(shortage(plant)).toBeUndefined();
  expect(solar.working).toBeFalse();
  expect(networkStats([plant, solar])).toMatchObject({ capacityKW: 180, generators: 1, solars: 1 });
  day = 1;
  const battery = add("battery");
  sim.addCable(plant.id, battery.id, 1);
  sim.tick(1);
  expect(plant.flow).toBe(360);
  expect(battery.charge).toBeCloseTo(0.18);
  expect(burner.fuel.coal).toBe(1);
  expect(burner.burn).toBe(0);
});

test("rotated pontoons reject shallow shoals even if the axle is over deep water", () => {
  const bed = { height: (x: number, z: number) => WORLD.SEA_LEVEL - (x > 4.6 && z > 3.9 ? 0.2 : 2) };
  expect(fitsHydro(bed, 0, 0, 0)).toBeFalse();
  expect(fitsHydro(bed, 0, 0, Math.PI / 2)).toBeTrue();
  expect(fitsHydro({ height: () => WORLD.SEA_LEVEL - 0.9 }, 0, 0, 0)).toBeFalse();
});

test("a real lake accepts a hydro plant, the dry spawn rejects one", () => {
  const world = new WorldGen(42);
  const check = (x: number, z: number) =>
    checkPlacement(world, { type: "hydro", x, z, from: { x, z }, machines: [] }).ok;
  expect(check(0, 0)).toBeFalse();
  let found = false;
  for (let x = -480; x < 480 && !found; x += 16)
    for (let z = -480; z < 480; z += 16) {
      if (world.height(x, z) < WORLD.SEA_LEVEL - 1 && check(x, z)) {
        found = true;
        break;
      }
    }
  expect(found).toBeTrue();
});
