import { expect, test } from "bun:test";
import { MACHINES } from "../../../src/shared/data/machines";
import { ASSEMBLING } from "../../../src/shared/data/production/assembling";
import { FLUIDS, type FluidKind } from "../../../src/shared/fluids/kinds";
import { contract, PETRO_STEP, projects } from "../../../src/shared/industry/contracts";
import type { MachineState } from "../../../src/shared/net/protocol";
import { PROCESS_BY_ID } from "../../../src/shared/petro/process";
import { petroRig } from "../../support/petro/rig";

const target = contract(PETRO_STEP);

test("the Petrochemical Complex is feasible: one plan of real recipes meets every figure with what 600 L/min gives", () => {
  expect(target).toMatchObject({ name: "industry.petro", phase: 4, clean: true, burnKW: 3000 });
  expect(projects.map((p) => p.name.slice(9))).toEqual([
    "corridor",
    "terminal",
    "petro",
    "fusion",
    "freight",
    "shipyard",
    "beacon",
  ]);
  /** Machines of each recipe, working flat out (a fraction: one of them part of the time). */
  const plan: Record<string, number> = {
    distill: 5, // 600 L/min of crude
    crack: 2,
    refine_fuel: 4, // 120 L/min of fuel
    plastic: 3, // 120 plastic/min
    rubber: 4.5, // 60 for the contract, 30 for the motors' cable
    lubricant: 0.75,
    bearing: 1.5,
  };
  const wet: Partial<Record<FluidKind, number>> = {};
  const solid: Record<string, number> = {};
  const add = (bag: Record<string, number>, key: string, n: number) => {
    bag[key] = (bag[key] ?? 0) + n;
  };
  for (const [id, n] of Object.entries(plan)) {
    const r = PROCESS_BY_ID.get(id)!;
    const perMin = (n * 60) / r.seconds;
    for (const [f, l] of r.fluids) add(wet as Record<string, number>, f, -l * perMin);
    for (const [f, l] of r.gives) add(wet as Record<string, number>, f, l * perMin);
    for (const [i, k] of r.makes) add(solid, i, k * perMin);
    for (const [i, k] of r.uses) add(solid, i, -k * perMin);
  }
  // The motors' chain in assemblers: 30 motors a minute from 30 rotors and 30 stators.
  const chain = { motor: 30, rotor: 30, stator: 30, insulated_cable: 60 };
  for (const [id, perMin] of Object.entries(chain)) {
    const r = ASSEMBLING.find((x) => x.id === id)!;
    add(solid, id, perMin);
    for (const i of r.inputs) add(solid, i.item, (-i.count * perMin) / r.outCount);
  }
  expect([-(wet.crude ?? 0), wet.fuel, solid.polymer, solid.motor]).toEqual([600, 120, 120, 30]);
  expect(solid.rubber).toBeGreaterThanOrEqual(60);
  expect([solid.rotor, solid.stator, solid.bearing, solid.insulated_cable].every((n) => (n ?? 0) >= 0)).toBe(true);
  // 3 MW out of what is left: fuel oil in one generator, the spare naphtha in another, the spare gas in a turbine.
  const mw = (kind: FluidKind) => ((wet[kind] ?? 0) * FLUIDS[kind].mj) / 60;
  expect(Math.min(wet.heavy_oil ?? 0, wet.naphtha ?? 0, wet.gas ?? 0, wet.lubricant ?? 0)).toBeGreaterThanOrEqual(0);
  expect(mw("heavy_oil") + mw("naphtha") + mw("gas")).toBeGreaterThanOrEqual(3);
  // And the only by-product left to handle is the crackers' wastewater: one treatment plant takes it all.
  expect(wet.wastewater).toBeLessThanOrEqual(60);
});

/** The complex, with its wells and towers on real pipes and everything downstream fed and emptied by hand. */
function complex() {
  const rig = petroRig();
  const { build, put, pipe, power } = rig;
  const wells = Array.from({ length: 5 }, () => put("oil_pump"));
  const crude = put("tank3");
  const towers = Array.from({ length: 5 }, () => put("distiller"));
  const hub = put("pipe_support");
  const stores = { naphtha: put("tank4"), heavy_oil: put("tank4"), gas: put("tank4") };
  for (const [i, w] of wells.entries()) pipe(w, i < 4 ? crude : hub, 0, i < 4 ? i : undefined);
  const racks = [put("pipe_support"), put("pipe_support"), put("pipe_support")];
  pipe(crude, hub, 0);
  for (const tower of towers) {
    pipe(hub, tower, undefined, 0);
    for (const [k, rack] of racks.entries()) pipe(tower, rack, 1 + k);
  }
  for (const [k, tank] of Object.values(stores).entries()) pipe(racks[k]!, tank, undefined, 0);
  const make = (type: MachineState["type"], recipe: string, n: number) =>
    Array.from({ length: n }, () => Object.assign(put(type), { recipe }));
  const plants = [
    ...make("fuel_refinery", "refine_fuel", 4),
    ...make("polymer_plant", "plastic", 3),
    ...make("polymer_plant", "rubber", 5),
    ...make("assembler", "motor", 2),
  ];
  const gen = put("fuel_gen");
  const loads = make("electrolyzer", "electrolysis", 4);
  for (const m of loads) build.machines.addCable(gen.id, m.id, 1);
  power(...wells, ...towers, ...plants);
  const feed = () => {
    for (const m of [...plants, ...loads]) {
      const r = PROCESS_BY_ID.get(m.recipe ?? "");
      m.fluids = Object.fromEntries((r?.fluids ?? []).map(([f, l]) => [f, l * 2]));
      m.input = r ? Object.fromEntries(r.uses.map(([i, n]) => [i, n * 2])) : { rotor: 2, stator: 2 };
      m.output = {};
    }
    gen.fluids = { heavy_oil: 100 };
  };
  const minute = (each = feed) => {
    for (let i = 0; i < 600; i++) {
      each();
      build.tick(0.1);
    }
  };
  return { ...rig, stores, towers, gen, minute, feed };
}

test("the certification measures real production: crude pumped, fuel refined, parts made and 3 MW burned, for three minutes", () => {
  const { build, minute } = complex();
  const industry = build.machines.industry;
  industry.load({ step: PETRO_STEP });
  expect(industry.requireProject(4)).toBe(true);
  minute(); // the first minute fills pipes and tanks
  for (let m = 0; m < target.minutes; m++) minute();
  const r = industry.report();
  expect(r.lastMinute?.wet?.crude).toBeCloseTo(600, 0);
  expect(r.lastMinute?.wet?.fuel).toBeCloseTo(120, 0);
  expect(r.lastMinute?.burned).toBeGreaterThanOrEqual(3000 * 60);
  expect(r.last).toMatchObject({ polymer: 120, rubber: 100, motor: 30 });
  expect([r.certified, r.streak, r.lastMinute?.blocked ?? 0]).toEqual([true, target.minutes, 0]);
  expect(MACHINES.fuel_gen.outputKW).toBeGreaterThanOrEqual(target.burnKW ?? 0);
});

test("a by-product nobody handles, or stock poured in by hand, certifies nothing", () => {
  const { build, minute, stores, towers, feed } = complex();
  const industry = build.machines.industry;
  industry.load({ step: PETRO_STEP });
  industry.requireProject(4);
  minute();
  minute();
  expect(industry.report().streak).toBe(2);
  // The fuel oil terminal is full: the towers stop with that outlet full, and the minute does not count.
  stores.heavy_oil.water = MACHINES.tank4.tank;
  for (const tower of towers) tower.fluids = { ...tower.fluids, heavy_oil: 240 };
  minute();
  const r = industry.report();
  expect(r.lastMinute?.blocked).toBeGreaterThan(30);
  expect(r.lastMinute?.wet?.crude ?? 0).toBeLessThan(600);
  expect([r.streak, r.certified]).toEqual([0, false]);
  // Full tanks are not production: a thousand barrels dropped into a warehouse move no counter.
  stores.heavy_oil.water = 0;
  const before = industry.report();
  const store = build.machines.add("storage", 900, 900, 0, 0, null);
  store.items = { polymer: 500, rubber: 500, motor: 500, packed_fuel: 500 };
  feed();
  build.tick(0.1);
  const after = industry.report();
  expect(
    [after.batch.polymer ?? 0, after.batch.motor ?? 0].every(
      (n, i) => n - ([before.batch.polymer, before.batch.motor][i] ?? 0) < 20,
    ),
  ).toBe(true);
  expect(after.wet?.fuel ?? 0).toBeLessThan((before.wet?.fuel ?? 0) + 5);
});
