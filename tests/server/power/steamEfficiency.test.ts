import { expect, test } from "bun:test";
import { ITEMS, isItemId } from "../../../src/shared/data/items";
import { MACHINES } from "../../../src/shared/data/machines";
import { buildRig } from "../../support/buildRig";
import { drills, empty, fuelLeft, run } from "../../support/refineRig";

const mj = (item: string) => (isItemId(item) ? (ITEMS[item].fuelMJ ?? 0) : 0);

/** Fuel (MJ) a lone power machine burns to give 180 kW (two drills) for 60 s. */
function burned(type: "generator" | "turbine") {
  const { build } = buildRig();
  const g = build.machines.add(type, 0, 0, 0, 0, null);
  g.fuel.coal = 10;
  g.water = MACHINES[type].tank; // a full boiler: 15 L of 30 boil away in the minute at a quarter load
  const ex = drills(build, 2, g);
  const before = fuelLeft(g, mj);
  run(build, 60, empty(ex));
  expect(ex.every((e) => e.working)).toBe(true);
  return before - fuelLeft(g, mj);
}

test("a steam turbine burns half the fuel per kWh of a combustion generator (fuelEfficiency 2)", () => {
  expect([MACHINES.generator.fuelEfficiency, MACHINES.turbine.fuelEfficiency]).toEqual([1, 2]);
  const gen = burned("generator");
  const tur = burned("turbine");
  expect(gen).toBeCloseTo((180 * 60) / 1000, 1); // 10.8 MJ
  expect(tur).toBeCloseTo(gen / 2, 1);
});
