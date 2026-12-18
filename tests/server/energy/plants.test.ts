import { expect, test } from "bun:test";
import { accept, takesKind } from "../../../src/server/belts/beltIo";
import { blankMachine, runConsumer } from "../../../src/server/machines/consumers";
import { ITEMS } from "../../../src/shared/data/items";
import type { MachineType } from "../../../src/shared/data/machines";
import { PLANTS } from "../../../src/shared/physics/energy";
import { fuelsFor, WASTE } from "../../../src/shared/refining/machines";
import { networkStats } from "../../../src/shared/rules/network";
import { fuelValue } from "../../../src/shared/vehicles/rover";
import { buildRig } from "../../support/buildRig";
import { drills, empty, fuelLeft, run } from "../../support/refineRig";

const make = (type: MachineType, id = 1) => blankMachine({ type, id, x: 0, z: 0, rot: 0, hue: 0, node: null });
const mj = (item: string) => ITEMS[item as keyof typeof ITEMS].fuelMJ ?? 0;
/** A fuelled, watered plant and `n` drills (90 kW each) on its network. */
function plant(type: "fusion" | "annihilator", n: number, inventory = {}) {
  const rig = buildRig(inventory);
  const g = rig.build.machines.add(type, 6, 0, 0, 0, null);
  g.fuel[fuelsFor(type)[0]!] = 2;
  g.water = 100;
  return { ...rig, g, ex: drills(rig.build, n, g) };
}

test("the assembler makes both fuels from the exact ingredients, in 8 s and 24 s", () => {
  const cell = make("assembler");
  cell.recipe = "fusion_cell";
  cell.input = { helium3: 9, coolant: 4 };
  runConsumer(cell, 1, 7.9);
  expect(cell.output.fusion_cell).toBeUndefined();
  runConsumer(cell, 1, 8.2);
  expect([cell.output.fusion_cell, cell.input.helium3, cell.input.coolant]).toEqual([2, 1, 0]);
  const am = make("assembler");
  am.recipe = "antimatter";
  am.input = { stable_matter: 4, quantum_core: 1 };
  runConsumer(am, 1, 23);
  expect(am.output.antimatter).toBeUndefined();
  runConsumer(am, 1, 30);
  expect([am.output.antimatter, am.input.stable_matter, am.input.quantum_core]).toEqual([1, 0, 0]);
  expect([ITEMS.fusion_cell.fuelMJ, ITEMS.fusion_cell.stackSize]).toEqual([1440, 50]);
  expect([ITEMS.antimatter.fuelMJ, ITEMS.antimatter.stackSize]).toEqual([10800, 20]);
});

test("each fuel feeds only its own plant: by belt, by hand, and never a rover", () => {
  const { build, p, g: fusion } = plant("fusion", 0, { antimatter: 3, fusion_cell: 3, coal: 3 });
  const am = build.machines.add("annihilator", 30, 0, 0, 0, null);
  const others = (["generator", "turbine", "reactor"] as const).map((t, i) =>
    build.machines.add(t, 60 + i * 20, 0, 0, 0, null),
  );
  for (const fuel of ["fusion_cell", "antimatter"] as const)
    expect(others.map((m) => takesKind(m, fuel) || accept(m, fuel))).toEqual([false, false, false]);
  expect([takesKind(fusion, "antimatter"), takesKind(fusion, "coal"), takesKind(am, "fusion_cell")]).toEqual([
    false,
    false,
    false,
  ]);
  expect([accept(am, "fusion_cell"), accept(am, "antimatter"), am.fuel.antimatter]).toEqual([false, true, 1]);
  fusion.fuel = {};
  for (let i = 0; i < PLANTS.fusion.capacity + 4; i++) accept(fusion, "fusion_cell");
  expect(fusion.fuel).toEqual({ fusion_cell: PLANTS.fusion.capacity }); // one a time, never past its hold
  fusion.fuel = {};
  build.handle(p, { t: "machine", id: fusion.id, op: "fuel", item: "antimatter" });
  build.handle(p, { t: "machine", id: fusion.id, op: "fuel", item: "coal" });
  expect([fusion.fuel, p.inventory.antimatter, p.inventory.coal]).toEqual([{}, 3, 3]);
  build.handle(p, { t: "machine", id: fusion.id, op: "fuel", item: "fusion_cell" });
  expect((fusion.fuel.fusion_cell ?? 0) + (p.inventory.fusion_cell ?? 0)).toBe(3); // moved, not copied
  expect(fusion.fuel.fusion_cell).toBeGreaterThan(0);
  expect([fuelValue("fusion_cell"), fuelValue("antimatter"), fuelValue("coal") > 0]).toEqual([0, 0, true]);
});

test("fusion gives up to 12 MW and burns cell and water for the real load only", () => {
  const { build, g, ex } = plant("fusion", 40); // 3600 kW
  const before = fuelLeft(g, mj);
  run(build, 10, empty(ex));
  expect(networkStats([g, ...ex]).capacityKW).toBe(12000);
  expect([g.working, ex.every((e) => e.working)]).toEqual([true, true]);
  expect(g.load).toBeCloseTo(0.3, 2);
  expect(before - fuelLeft(g, mj)).toBeCloseTo(36, 0); // 3.6 MW for 10 s, not a joule more
  expect(100 - g.water).toBeCloseTo(4 * 0.3 * 10, 0);
  expect(g.output[WASTE.ITEM]).toBeUndefined();
  const idle = plant("fusion", 0);
  run(idle.build, 5);
  expect([idle.g.working, fuelLeft(idle.g, mj), idle.g.water]).toEqual([false, 2880, 100]); // no demand, nothing spent
});

test("antimatter gives 36 MW; both plants share one 48 MW network by their size", () => {
  const { build, g: am, ex } = plant("annihilator", 200); // 18 MW
  const fusion = build.machines.add("fusion", -30, 0, 0, 0, null);
  run(build, 1, empty(ex));
  expect(networkStats([am, ...ex]).capacityKW).toBe(36000);
  fusion.fuel.fusion_cell = 1;
  fusion.water = 100;
  build.machines.addCable(am.id, fusion.id, 3);
  run(build, 4, empty(ex));
  expect(networkStats([am, fusion, ...ex]).capacityKW).toBe(48000);
  expect(am.load).toBeCloseTo(18000 / 48000, 2);
  expect(fusion.load).toBeCloseTo(am.load, 2);
  expect(100 - am.water).toBeCloseTo(8 * 0.5 * 1 + 8 * 0.375 * 4, 0); // 1 s alone, 4 s shared
  expect(ex.every((e) => e.working)).toBeTrue();
});

test("no water or no fuel: a safe stop that spends nothing, and it restarts by itself", () => {
  const { build, g, ex } = plant("annihilator", 4);
  g.water = 0;
  run(build, 3, empty(ex));
  expect([g.powered, g.working, g.burn, g.fuel.antimatter, ex[0]?.working]).toEqual([false, false, 0, 2, false]);
  g.water = 100;
  run(build, 1, empty(ex));
  expect([g.working, ex[0]?.working]).toEqual([true, true]);
  g.fuel = {};
  g.burn = 0;
  run(build, 2, empty(ex));
  expect([g.powered, g.working, ex[0]?.working, g.water]).toEqual([false, false, false, g.water]);
  const water = g.water;
  run(build, 2, empty(ex));
  expect(g.water).toBe(water); // dead: no water boiled either
  g.fuel.antimatter = 1;
  run(build, 1, empty(ex));
  expect([g.working, g.burn > 10000, g.fuel.antimatter]).toEqual([true, true, 0]);
});

test("a spent cell leaves no waste, and energy out never exceeds the fuel burnt", () => {
  const { build, g, ex } = plant("fusion", 100); // 9 MW
  g.fuel.fusion_cell = 1;
  g.burn = 4.5; // half a second left of the cell in the chamber
  run(build, 2, empty(ex));
  expect([g.fuel.fusion_cell, g.output]).toEqual([0, {}]);
  const spent = 1440 + 4.5 - g.burn;
  expect(spent).toBeLessThanOrEqual(9 * 2 + 1e-6);
  expect(9 * 2 - spent).toBeLessThanOrEqual(9 * 0.1 + 1e-6); // at most the tick in which the cell ran out
  g.burn = 9; // the last second of fuel
  run(build, 3, empty(ex));
  expect([g.burn, g.working, ex.some((e) => e.working)]).toEqual([0, false, false]);
});

test("plants work alongside batteries and older generators", () => {
  const { build, g } = plant("fusion", 0);
  const battery = build.machines.add("battery", 20, 0, 0, 0, null);
  const gen = build.machines.add("generator", 40, 0, 0, 0, null);
  gen.fuel.coal = 5;
  build.machines.addCable(g.id, battery.id, 3);
  build.machines.addCable(g.id, gen.id, 3);
  const before = fuelLeft(g, mj);
  run(build, 5);
  expect(battery.charge ?? 0).toBeGreaterThan(0);
  expect(networkStats([g, gen]).capacityKW).toBe(12000 + 240);
  expect(before - fuelLeft(g, mj)).toBeLessThan(2); // only what the battery took
});
