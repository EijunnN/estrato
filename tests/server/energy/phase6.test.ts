import { expect, test } from "bun:test";
import { stationStage } from "../../../src/client/campaign/finale/OrbitalStation";
import { blankMachine } from "../../../src/server/machines/consumers";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LAUNCHED } from "../../../src/shared/campaign/comms";
import { ENERGY_PHASE, sanitizeCampaign } from "../../../src/shared/campaign/phases";
import type { MachineType } from "../../../src/shared/data/machines";
import { freshTech, techAvailable, techDone } from "../../../src/shared/data/tech";
import { through } from "../../../src/shared/industry/contracts";
import { campaignRig } from "../../support/campaignRig";
import { createRoom } from "../../support/roomHarness";

test("phase 6 opens only after phase 5 is launched, at a nearby nexus, and unlocks energy for the room", () => {
  const { campaign, p, tech, build, heard, sent } = campaignRig({ fusion: 1 });
  const nexus = build.machines.add("nexus", 3, 0, 0, 0, null);
  const assembler = build.machines.add("assembler", 0, 5, 0, 0, null);
  const begin = () => campaign.handle(p, { t: "phase_begin", nexusId: nexus.id });
  const pick = () => build.handle(p, { t: "machine", id: assembler.id, op: "recipe", recipe: "fusion_cell" });
  expect([tech.select("energy"), techAvailable(tech.state, "energy")]).toEqual([false, false]); // never researched
  pick();
  build.handle(p, { t: "build", item: "fusion", x: 20, z: 0, rot: 0 });
  expect([assembler.recipe, build.machines.all.size, p.inventory.fusion]).toEqual([null, 2, 1]);
  expect(sent.filter((m) => m.t === "built" && m.reason === "Inicia la fase 6 en el Nexo")).toHaveLength(2);
  campaign.load({ phase: 4, completed: true });
  begin();
  expect([campaign.state.phase, techDone(tech.state, "energy")]).toEqual([5, false]); // one expansion at a time
  begin();
  expect(campaign.state.phase).toBe(5); // phase 5 still in play
  campaign.load({ phase: 5, completed: true });
  p.state.x = 100;
  begin();
  expect(campaign.state.phase).toBe(5); // too far from the nexus
  p.state.x = 0;
  begin();
  expect([campaign.state.phase, campaign.state.completed, campaign.state.done]).toEqual([6, false, []]);
  expect(techDone(tech.state, "energy")).toBeTrue();
  expect(heard).toContainEqual({ t: "techUnlocked", tech: "energy", by: null });
  pick();
  expect(assembler.recipe).toBe("fusion_cell");
  expect(techDone({ ...freshTech(), sandbox: true }, "energy")).toBeTrue();
});

test("objectives read real generation: a star grid needs both plants and a running accelerator on live cables", () => {
  const { campaign, p, build, heard } = campaignRig();
  const add = (type: MachineType, x: number) => build.machines.add(type, x, 0, 0, 0, null);
  const nexus = add("nexus", 3);
  campaign.load({ phase: 5, completed: true });
  campaign.handle(p, { t: "phase_begin", nexusId: nexus.id });
  const [fusion, am, beam, gate] = [
    add("fusion", 20),
    add("annihilator", 40),
    add("accelerator", 60),
    add("power_switch", 50),
  ];
  campaign.check();
  expect(campaign.state.done).toEqual([]); // built, not running
  fusion.working = true;
  campaign.check();
  expect(campaign.state.done).toEqual(["plasma"]);
  am.working = beam.working = true;
  campaign.check();
  expect(campaign.state.done).toEqual(["plasma", "antipower"]); // three machines, three separate networks
  build.machines.addCable(fusion.id, am.id, 3);
  build.machines.addCable(am.id, gate.id, 1);
  build.machines.addCable(gate.id, beam.id, 1);
  gate.open = true;
  campaign.check();
  expect(campaign.state.done).not.toContain("dual_grid"); // the switch isolates the accelerator
  gate.open = false;
  beam.working = false;
  campaign.check();
  expect(campaign.state.done).not.toContain("dual_grid"); // wired, but the accelerator is stopped
  beam.working = true;
  campaign.check();
  expect(campaign.state.done).toEqual(["plasma", "antipower", "dual_grid"]);
  expect(campaign.launch(p, nexus)).not.toBeNull(); // cargo missing
  Object.assign(p.inventory, ENERGY_PHASE.cargo);
  campaign.handle(p, { t: "phase_deliver", nexusId: nexus.id });
  expect(campaign.state.cargo).toEqual(ENERGY_PHASE.cargo);
  expect(campaign.launch(p, nexus)).toContain("[I]");
  build.machines.industry.load({ step: through(6) });
  expect(campaign.launch(p, nexus)).toBeNull();
  expect(heard).toContainEqual({ t: "phaseLaunched", phase: 6, nexusId: nexus.id, by: "P1" });
  expect(heard).toContainEqual({ t: "comms", text: LAUNCHED[6]! });
  p.state.x = 100;
  campaign.handle(p, { t: "phase_begin", nexusId: nexus.id });
  expect([campaign.state.phase, campaign.state.completed]).toEqual([6, true]); // finished: only a Nexus opens the next
  for (const c of [
    { phase: 4, completed: true },
    { phase: 5 },
    { phase: 5, completed: true },
    { phase: 6 },
    campaign.state,
  ])
    expect(stationStage({ completed: false, ...c })).toBe(4); // the station stays fully lit
});

test("SQLite keeps phase 6, the energy tech and each plant's fuel, burn and water", () => {
  const db = new RoomStore(":memory:");
  const first = createRoom("estelar", db, { sandbox: false });
  first.room.save();
  first.room.dispose();
  const save = db.load("estelar")!;
  const plant = { type: "fusion" as const, id: 1, x: 30, z: 0, rot: 0, hue: 0, node: null };
  save.campaign = { phase: 6, done: ["plasma"], flags: [], cargo: { fusion_cell: 7, antimatter: 2 }, completed: false };
  save.tech = { ...freshTech(), unlocked: ["physics", "energy"] };
  save.machines = [
    { ...blankMachine(plant), fuel: { fusion_cell: 3 }, burn: 700, water: 55 },
    {
      ...blankMachine({ ...plant, type: "annihilator", id: 2, x: 60 }),
      fuel: { antimatter: 5 },
      burn: 9000,
      water: 80,
    },
  ];
  db.save("estelar", save);
  const loaded = createRoom("estelar", db, { sandbox: false });
  const welcome = loaded.join("Ana").last("welcome")!;
  expect(welcome.campaign).toEqual({ ...save.campaign, industryPending: true });
  expect(welcome.tech.unlocked).toEqual(expect.arrayContaining(["physics", "energy"]));
  expect(welcome.machines.map((m) => [m.type, m.fuel, Math.round(m.burn), Math.round(m.water)])).toEqual([
    ["fusion", { fusion_cell: 3 }, 700, 55],
    ["annihilator", { antimatter: 5 }, 9000, 80],
  ]);
  loaded.room.save();
  loaded.room.dispose();
  expect(db.load("estelar")?.campaign).toEqual(save.campaign); // rejoining and saving again changes nothing
  db.close();
});

test("older saves keep their campaign: phases 1-4 as they were, anything unknown made safe", () => {
  expect(sanitizeCampaign({ phase: 4, completed: true })).toMatchObject({ phase: 4, completed: true });
  expect(sanitizeCampaign({ phase: 2, done: ["compound"] })).toMatchObject({ phase: 2, done: ["compound"] });
  expect(sanitizeCampaign({ phase: 5, completed: true, done: ["plasma"] })).toMatchObject({ phase: 5, done: [] });
  expect(sanitizeCampaign({ phase: 10 }).phase).toBe(4);
  expect(sanitizeCampaign(undefined)).toMatchObject({ phase: 1, completed: false });
  expect(sanitizeCampaign({ phase: 6, cargo: { fusion_cell: 99, coal: 5 } }).cargo).toEqual({ fusion_cell: 24 });
});
