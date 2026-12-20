import { expect, test } from "bun:test";
import { diagnosis } from "../../../src/shared/control/status";
import { ITEMS } from "../../../src/shared/data/items";
import { MACHINES } from "../../../src/shared/data/machines";
import { FLUIDS, type FluidKind } from "../../../src/shared/fluids/kinds";
import { t } from "../../../src/shared/i18n/t";
import type { MachineState } from "../../../src/shared/net/protocol";
import { PROCESSES } from "../../../src/shared/petro/recipes";
import { petroRig, run } from "../../support/petro/rig";

/** A generator fed by pipe and `n` electrolyzers kept full of water and empty of gas: n × 900 kW of steady demand. */
function grid(type: "fuel_gen" | "gas_turbine" | "combined", n: number) {
  const rig = petroRig();
  const gen = rig.put(type);
  const loads = Array.from({ length: n }, () => rig.put("electrolyzer"));
  for (const m of loads) rig.build.machines.addCable(gen.id, m.id, 1);
  const each = () => {
    for (const m of loads) m.fluids = { water: 100 };
  };
  return { ...rig, gen, loads, each };
}
const burned = (gen: MachineState, kind: FluidKind, had: number) =>
  had - (gen.fluids?.[kind] ?? 0) - gen.burn / FLUIDS[kind].mj;

test("a fuel generator burns what its network asks for: 144 L/min of fuel oil at 3.6 MW, half of it at half load", () => {
  expect([MACHINES.fuel_gen.outputKW, MACHINES.gas_turbine.outputKW, MACHINES.combined.outputKW]).toEqual([
    ...[3600, 6000, 12000],
  ]);
  for (const [n, litres] of [
    [4, 144],
    [2, 72],
  ] as const) {
    const { build, gen, each } = grid("fuel_gen", n);
    gen.fluids = { heavy_oil: 180 };
    run(build, 60, each);
    expect(gen.load).toBeCloseTo(n / 4, 5);
    expect(burned(gen, "heavy_oil", 180)).toBeCloseTo(litres, 3);
  }
  // With nobody asking, it burns nothing; with nothing in its tank, it says so.
  const { build, gen, loads } = grid("fuel_gen", 1);
  gen.fluids = { fuel: 50 };
  run(build, 30);
  expect([gen.fluids.fuel, gen.burn, loads[0]!.working]).toEqual([50, 0, false]);
  gen.fluids = {};
  expect(diagnosis(gen)).toBe(t("petro.noFuelPipe"));
});

test("fuel comes by pipe from a tank, gas turbines take gases only, and a combined cycle stops without water", () => {
  const { build, put, pipe, gen, each } = grid("gas_turbine", 6);
  const gas = put("tank2");
  Object.assign(gas, { water: 9000, fluid: "gas" });
  pipe(gas, gen, 0, 0);
  run(build, 60, each);
  // 6 × 900 kW = 5.4 MW of its 6: 540 L/min of gas at 0.6 MJ/L.
  expect(gen.load).toBeCloseTo(0.9, 5);
  // (less the first tick, before any gas had reached it: 0.9 L).
  expect(9000 - gas.water - (gen.fluids?.gas ?? 0) - gen.burn / 0.6).toBeCloseTo(540 - 0.9, 2);
  // A liquid fuel never enters a gas turbine.
  const oil = put("tank2");
  const turbine = put("gas_turbine");
  Object.assign(oil, { water: 500, fluid: "fuel" });
  pipe(oil, turbine, 0, 0);
  run(build, 10);
  expect([oil.water, turbine.fluids]).toEqual([500, {}]);
  // 12 MW with fuel and water (300 L/min at full load, a third less fuel per kW); no water, no power.
  const cc = grid("combined", 12);
  cc.gen.fluids = { fuel: 600, water: 600 };
  run(cc.build, 60, () => {
    cc.each();
    cc.gen.fluids!.water = 600;
  });
  expect(cc.gen.load).toBeCloseTo(0.9, 5);
  expect(burned(cc.gen, "fuel", 600)).toBeCloseTo((10.8 / 1.5 / 2.4) * 60, 2);
  cc.gen.fluids = { fuel: 600 };
  run(cc.build, 5, cc.each);
  expect([cc.gen.working, cc.gen.fluids.fuel, diagnosis(cc.gen)]).toEqual([false, 600, t("status.noWater")]);
});

test("no recipe makes energy out of nothing: fuels out never exceed fuels, crude and electricity in", () => {
  /** What a litre is worth burned in the best generator (a combined cycle); crude counts as what it can become. */
  const worth = (kind: FluidKind) => (kind === "crude" ? 4 : FLUIDS[kind].mj) * 1.5;
  for (const r of PROCESSES) {
    const wet = (side: Array<[FluidKind, number]>) => side.reduce((n, [k, l]) => n + worth(k) * l, 0);
    // A barrel of crude is worth the 50 L of crude in it.
    const item = (i: (typeof r.uses)[number][0]) =>
      i === "crude_oil" ? worth("crude") * 50 : (ITEMS[i].fuelMJ ?? 0) * 1.5;
    const solid = (side: typeof r.uses) => side.reduce((n, [i, k]) => n + item(i) * k, 0);
    const spent = (MACHINES[r.machine].drawKW * r.seconds) / 1000;
    expect([r.id, wet(r.gives) + solid(r.makes) <= wet(r.fluids) + solid(r.uses) + spent + 1e-9]).toEqual([r.id, true]);
  }
  // The loop the spec names: water split with 900 kW gives hydrogen worth less than that in any generator.
  const e = PROCESSES.find((r) => r.id === "electrolysis")!;
  const hydrogenKW = ((e.gives[0]![1] * FLUIDS.hydrogen.mj * 1.5) / e.seconds) * 1000;
  expect(hydrogenKW).toBeLessThan(MACHINES.electrolyzer.drawKW);
  // And a container holds exactly the energy of the 50 L in it.
  for (const [item, kind] of [
    ["packed_fuel", "fuel"],
    ["packed_turbofuel", "turbofuel"],
    ["packed_naphtha", "naphtha"],
  ] as const)
    expect(ITEMS[item].fuelMJ).toBe(50 * FLUIDS[kind].mj);
});
