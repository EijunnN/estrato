import { expect, test } from "bun:test";
import { type CampaignWorld, deedsSeen, objectiveMet } from "../../../src/server/campaign/detect";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { freshTech } from "../../../src/shared/data/tech";
import type { MachineState } from "../../../src/shared/net/protocol";
import { emptyGear } from "../../../src/shared/net/survivalMsgs";

/** A world over `sim`'s machines and cables, with whatever else the test sets. */
const world = (sim: MachineSim, over: Partial<CampaignWorld> = {}): CampaignWorld => ({
  ...{ machines: [...sim.all.values()], cables: [...sim.cables.values()], belts: [], pipes: [], structures: [] },
  ...{ trains: [], players: [], tech: freshTech(), flags: [] },
  ...over,
});
const add = (sim: MachineSim, type: MachineState["type"], x: number, fields: Partial<MachineState> = {}) =>
  Object.assign(sim.add(type, x, 0, 0, 30, null), fields);

test("reconnaissance: a scanner pulse, ferrite mined and branches picked up, all three", () => {
  const sim = new MachineSim();
  expect(objectiveMet("recon", world(sim, { flags: ["scan"] }))).toBe(false);
  expect(objectiveMet("recon", world(sim, { flags: ["ferrite"] }))).toBe(false);
  expect(objectiveMet("recon", world(sim, { flags: ["ferrite", "branches"] }))).toBe(false);
  expect(objectiveMet("recon", world(sim, { flags: ["scan", "ferrite"] }))).toBe(false);
  expect(objectiveMet("recon", world(sim, { flags: ["branches", "scan", "ferrite"] }))).toBe(true);
  const players = [{ inventory: { ferrite_ore: 3, branches: 2 }, gear: emptyGear() }];
  expect(deedsSeen(world(sim, { players }))).toEqual(["ferrite", "branches"]);
  add(sim, "extractor", 0, { ore: "ferrite_ore", working: true });
  expect(deedsSeen(world(sim))).toEqual(["ferrite"]); // a drill on ferrite counts too
});

test("first power: a working extractor and a generator on one cable network", () => {
  const sim = new MachineSim();
  const ex = add(sim, "extractor", 0, { working: true });
  const gen = add(sim, "generator", 12);
  expect(objectiveMet("first_power", world(sim))).toBe(false); // no cable yet
  sim.addCable(ex.id, gen.id, 3);
  expect(objectiveMet("first_power", world(sim))).toBe(true);
  ex.working = false;
  expect(objectiveMet("first_power", world(sim))).toBe(false);
});

test("smelter and nexus; first belt needs basic logistics and a belt into a storage or nexus", () => {
  const sim = new MachineSim();
  const sm = add(sim, "smelter", 0);
  expect(objectiveMet("smelt_nexus", world(sim))).toBe(false);
  const nx = add(sim, "nexus", 12);
  expect(objectiveMet("smelt_nexus", world(sim))).toBe(true);
  const belts = [{ from: sm.id, to: nx.id }];
  expect(objectiveMet("first_belt", world(sim, { belts }))).toBe(false); // not researched
  const tech = { ...freshTech(), unlocked: ["logistics" as const] };
  expect(objectiveMet("first_belt", world(sim, { belts, tech }))).toBe(true);
  expect(objectiveMet("first_belt", world(sim, { belts: [{ from: nx.id, to: sm.id }], tech }))).toBe(false);
});

test("compound production, pressurised steam and hostile extraction", () => {
  const sim = new MachineSim();
  add(sim, "assembler", 0, { working: true });
  const slabs = [1, 2, 3].map(() => ({ type: "foundation" as const }));
  expect(objectiveMet("compound", world(sim, { structures: slabs }))).toBe(false);
  expect(objectiveMet("compound", world(sim, { structures: [...slabs, { type: "foundation" }] }))).toBe(true);
  const pump = add(sim, "pump", 20);
  const tank = add(sim, "fluid_tank", 30);
  const turbine = add(sim, "turbine", 40, { working: true });
  const pipes = [
    { a: pump.id, b: tank.id },
    { a: tank.id, b: turbine.id },
  ];
  expect(objectiveMet("steam", world(sim, { pipes }))).toBe(true); // through a tank
  expect(objectiveMet("steam", world(sim, { pipes: pipes.slice(0, 1) }))).toBe(false);
  const masked = [{ inventory: {}, gear: { ...emptyGear(), face: "respirator" as const } }];
  add(sim, "extractor", 50, { ore: "titanium_ore" });
  const gc = add(sim, "gas_collector", 60);
  const store = add(sim, "fluid_tank", 70);
  const gasPipe = [{ a: gc.id, b: store.id }];
  expect(objectiveMet("toxic", world(sim, { pipes: gasPipe, players: masked }))).toBe(true);
  expect(objectiveMet("toxic", world(sim, { pipes: gasPipe, players: [{ inventory: {}, gear: emptyGear() }] }))).toBe(
    false,
  );
});

test("heavy logistics: a drone route on one channel or a train on a line; both for the integrated network", () => {
  const sim = new MachineSim();
  add(sim, "drone_port", 0, { droneMode: "send", channel: 3, hasDrone: true });
  const rx = add(sim, "drone_port", 20, { droneMode: "receive", channel: 4 });
  expect(objectiveMet("heavy_logistics", world(sim))).toBe(false);
  rx.channel = 3;
  expect(objectiveMet("heavy_logistics", world(sim))).toBe(true);
  expect(objectiveMet("integrated", world(sim))).toBe(false);
  expect(objectiveMet("integrated", world(sim, { trains: [{ status: "moving" }] }))).toBe(true);
  expect(objectiveMet("heavy_logistics", world(new MachineSim(), { trains: [{ status: "no_route" }] }))).toBe(false);
});

test("high power: a manufacturer with a running reactor or solar and a battery on one network; fission", () => {
  const sim = new MachineSim();
  add(sim, "manufacturer", 0);
  const sol = add(sim, "solar", 20);
  const bat = add(sim, "battery", 30);
  expect(objectiveMet("high_power", world(sim))).toBe(false);
  sim.addCable(sol.id, bat.id, 2);
  expect(objectiveMet("high_power", world(sim))).toBe(true);
  const sim2 = new MachineSim();
  add(sim2, "manufacturer", 0);
  const reactor = add(sim2, "reactor", 30, { working: true, water: 0 });
  expect(objectiveMet("high_power", world(sim2))).toBe(true);
  expect(objectiveMet("fission", world(sim2))).toBe(false); // no cooling water
  reactor.water = 40;
  expect(objectiveMet("fission", world(sim2))).toBe(true);
});
