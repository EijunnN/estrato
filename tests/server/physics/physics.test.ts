import { expect, test } from "bun:test";
import { accept, takeOne } from "../../../src/server/belts/beltIo";
import { blankMachine, runConsumer } from "../../../src/server/machines/consumers";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { PipeSim } from "../../../src/server/pipes/PipeSim";
import { QUANTUM_PHASE } from "../../../src/shared/campaign/phases";
import type { MachineType } from "../../../src/shared/data/machines";
import { freshTech } from "../../../src/shared/data/tech";
import { through } from "../../../src/shared/industry/contracts";
import { efficiency } from "../../../src/shared/physics/cycles";
import { fluidOf } from "../../../src/shared/refining/fluids";
import { campaignRig } from "../../support/campaignRig";
import { createRoom } from "../../support/roomHarness";

const make = (type: MachineType, id = 1) => blankMachine({ type, id, x: 0, z: 0, rot: 0, hue: 0, node: null });
test("deep deposit to orbital core, including belt separation and finite gas", () => {
  const drill = make("deep_drill"),
    cryo = make("cryostat"),
    assembler = make("assembler");
  runConsumer(drill, 1, 18);
  expect(drill.output).toEqual({ iridium: 9, helium3: 6 });
  expect(takeOne(drill, (id) => id === "helium3")).toBe("helium3");
  expect(accept(cryo, "helium3")).toBeTrue();
  expect(accept(cryo, "iridium")).toBeFalse();
  expect(fluidOf(cryo)).toBe("gas");
  cryo.water = 6;
  runConsumer(cryo, 1, 6);
  expect([cryo.output.coolant, cryo.water]).toEqual([4, 0]);
  assembler.recipe = "superconductor";
  assembler.input = { iridium: 4, copper_ingot: 6 };
  runConsumer(assembler, 1, 10);
  const accelerator = make("accelerator");
  accelerator.input = { helium3: 4, superconductor: assembler.output.superconductor };
  runConsumer(accelerator, 1, 20);
  expect(accelerator.output.exotic).toBe(2);
  const chamber = make("containment");
  chamber.input = accelerator.output;
  runConsumer(chamber, 1, 12);
  const fab = make("quantum_fab");
  fab.input = { ...chamber.output, superconductor: 2, quantum_cpu: 1 };
  runConsumer(fab, 1, 12);
  expect(fab.output.quantum_core).toBe(1);
  expect(fab.input.stable_matter).toBe(0);
});

function thermalRig() {
  const sim = new MachineSim(),
    pipes = new PipeSim(sim);
  const add = (type: MachineType) => sim.add(type, 0, 0, 0, 0, null);
  const source = add("reactor"),
    lab = add("accelerator"),
    tower = add("cooling_tower"),
    pump = add("pump");
  source.burn = 10000;
  source.water = 500;
  lab.input = { helium3: 40, superconductor: 40 };
  tower.input.coolant = 6;
  for (const m of [lab, tower, pump]) sim.addCable(source.id, m.id, 1);
  pipes.add(pump.id, tower.id, 10, 2);
  const tick = (n: number) => {
    for (let i = 0; i < n; i++) {
      sim.tick(0.1);
      pipes.tick(0.1);
    }
  };
  return { sim, pipes, lab, tower, tick };
}
test("a disconnected tower cannot cool the accelerator, trip holds until safe restart", () => {
  const { tick, lab, tower } = thermalRig();
  expect(efficiency(60)).toBe(1);
  expect(efficiency(85)).toBeLessThan(0.5);
  tick(200);
  expect(lab.tripped).toBeTrue();
  expect(lab.working).toBeFalse();
  const progress = lab.progress;
  tick(180);
  expect(lab.progress).toBe(progress);
  expect(lab.tripped).toBeTrue();
  tick(160);
  expect(lab.tripped).toBeFalse();
  expect(lab.working).toBeTrue();
  expect(tower.input.coolant).toBe(6);
});
test("water pipe carries cooling, recovers one cartridge and isolation breaks circulation", () => {
  const { lab, tower, tick, pipes } = thermalRig();
  const link = pipes.add(tower.id, lab.id, 10, 2);
  tick(650);
  expect(lab.temperature).toBeLessThan(60);
  expect(lab.output.exotic).toBeGreaterThanOrEqual(6);
  expect(tower.input.coolant).toBeLessThan(6);
  expect(tower.input.coolant).toBeGreaterThanOrEqual(3);
  expect(tower.output).toEqual({});
  pipes.remove(link.id);
  tick(220);
  expect(lab.cooling).toBe(0);
  expect(lab.tripped).toBeTrue();
});

test("phase 5 is optional, begun at a nearby nexus, and requires a cooled accelerator and real cargo", () => {
  const { campaign, p, tech, build, heard } = campaignRig();
  const add = (type: MachineType) => build.machines.add(type, 3, 0, 0, 0, null);
  const nexus = add("nexus");
  const begin = () => campaign.handle(p, { t: "phase_begin", nexusId: nexus.id });
  begin();
  expect(campaign.state.phase).toBe(1);
  expect(tech.select("physics")).toBeFalse();
  build.machines.industry.load({ step: through(4) });
  campaign.load({ phase: 4, completed: true });
  p.state.x = 100;
  begin();
  expect(campaign.state.phase).toBe(4);
  p.state.x = 0;
  begin();
  expect(campaign.state.phase).toBe(5);
  expect(tech.allowed("accelerator")).toBeTrue();
  add("deep_drill").working = true;
  add("containment");
  add("quantum_fab").working = true;
  const beam = add("accelerator");
  beam.working = true;
  campaign.check();
  expect(campaign.state.done).not.toContain("cryogenics");
  beam.cooling = 4;
  campaign.check();
  expect(campaign.state.done.length).toBe(3);
  expect(campaign.launch(p, nexus)).not.toBeNull();
  Object.assign(p.inventory, QUANTUM_PHASE.cargo);
  campaign.handle(p, { t: "phase_deliver", nexusId: nexus.id });
  begin();
  expect(campaign.launch(p, nexus)).toBeNull();
  expect(campaign.state.completed).toBeTrue();
  expect(heard).toContainEqual({ t: "phaseLaunched", phase: 5, nexusId: nexus.id, by: "P1" });
});

test("SQLite keeps the opt-in contract, cargo and the thermal latch, recalculating cooling", () => {
  const db = new RoomStore(":memory:");
  const original = createRoom("umbral", db, { sandbox: false });
  original.room.save();
  original.room.dispose();
  const save = db.load("umbral")!;
  save.campaign = { phase: 5, done: ["strata"], flags: [], cargo: { quantum_core: 3 }, completed: false };
  save.tech = { ...freshTech(), unlocked: ["physics"] };
  save.machines = [{ ...make("accelerator"), tripped: true, temperature: 87, cooling: 7 }];
  db.save("umbral", save);
  const loaded = createRoom("umbral", db, { sandbox: false });
  const welcome = loaded.join("Ana").last("welcome")!;
  expect(welcome.campaign).toEqual(save.campaign);
  expect(welcome.machines[0]).toMatchObject({ temperature: 87, tripped: true, cooling: 0 });
  expect(welcome.tech.unlocked).toContain("physics");
  loaded.room.dispose();
  db.close();
});
