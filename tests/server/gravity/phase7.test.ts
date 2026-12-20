import { expect, test } from "bun:test";
import { stationStage } from "../../../src/client/campaign/finale/OrbitalStation";
import { transitStage } from "../../../src/client/gravity/transitYard";
import { blankMachine } from "../../../src/server/machines/consumers";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LAUNCHED, PHASE_BRIEF } from "../../../src/shared/campaign/comms";
import { contractHint, contractPhase, GRAVITY_PHASE, LAST_EXPANSION } from "../../../src/shared/campaign/expansions";
import { sanitizeCampaign } from "../../../src/shared/campaign/phases";
import type { MachineType } from "../../../src/shared/data/machines";
import { freshTech, techAvailable, techDone } from "../../../src/shared/data/tech";
import { through } from "../../../src/shared/industry/contracts";
import { campaignRig } from "../../support/campaignRig";
import { createRoom } from "../../support/roomHarness";

test("phase 7 opens only after phase 6 is launched, at a nearby nexus, and unlocks gravity for the room", () => {
  const { campaign, p, tech, build, heard, sent } = campaignRig({ graviton_synth: 1 });
  const nexus = build.machines.add("nexus", 3, 0, 0, 0, null);
  const forge = build.machines.add("field_forge", 0, 6, 0, 0, null);
  const begin = () => campaign.handle(p, { t: "phase_begin", nexusId: nexus.id });
  const pick = () => build.handle(p, { t: "machine", id: forge.id, op: "recipe", recipe: "grav_coil" });
  expect([contractPhase("gravity"), contractHint("gravity")]).toEqual([7, "Inicia la fase 7 en el Nexo"]);
  expect([tech.select("gravity"), techAvailable(tech.state, "gravity")]).toEqual([false, false]); // never researched
  build.handle(p, { t: "build", item: "graviton_synth", x: 30, z: 0, rot: 0 });
  expect([build.machines.all.size, p.inventory.graviton_synth]).toEqual([2, 1]);
  expect(sent.at(-1)).toMatchObject({ t: "built", ok: false, reason: "Inicia la fase 7 en el Nexo" });
  campaign.load({ phase: 5, completed: true });
  begin();
  expect([campaign.state.phase, techDone(tech.state, "gravity")]).toEqual([6, false]); // one expansion at a time
  begin();
  expect(campaign.state.phase).toBe(6); // phase 6 still in play
  build.machines.industry.load({ step: through(7) });
  campaign.load({ phase: 6, completed: true });
  p.state.x = 100;
  begin();
  expect(campaign.state.phase).toBe(6); // too far from the nexus
  p.state.x = 0;
  begin();
  expect([campaign.state.phase, campaign.state.completed, campaign.state.done]).toEqual([7, false, []]);
  expect(techDone(tech.state, "gravity")).toBeTrue();
  expect(heard).toContainEqual({ t: "techUnlocked", tech: "gravity", by: null });
  expect(heard).toContainEqual({ t: "comms", text: PHASE_BRIEF[7]! });
  pick();
  expect(forge.recipe).toBe("grav_coil");
  p.state.x = 24;
  build.handle(p, { t: "build", item: "graviton_synth", x: 30, z: 0, rot: 0 });
  expect([build.machines.all.size, p.inventory.graviton_synth]).toEqual([3, 0]);
  expect(techDone({ ...freshTech(), sandbox: true }, "gravity")).toBeTrue();
});

test("the five objectives read the real world, and the transit cargo closes the last expansion", () => {
  const { campaign, p, build, heard } = campaignRig();
  const add = (type: MachineType, x: number, z = 0) => build.machines.add(type, x, z, 0, 0, null);
  const nexus = add("nexus", 3);
  build.machines.industry.load({ step: through(7) });
  campaign.load({ phase: 6, completed: true });
  campaign.handle(p, { t: "phase_begin", nexusId: nexus.id });
  const check = () => {
    campaign.check();
    return campaign.state.done;
  };
  const [synth, field, forge, anchor] = [
    add("graviton_synth", 20),
    add("gravity_field", 40),
    add("field_forge", 60),
    add("grav_anchor", 96, 96),
  ];
  expect(check()).toEqual([]); // built, not running
  synth.working = true;
  expect(check()).toEqual(["graviton"]);
  field.working = true;
  expect(check()).toEqual(["graviton"]); // a field left in normal gravity bends nothing
  field.field = 1;
  expect(check()).toEqual(["graviton", "field"]);
  // Suspended industry: four held decks and a machine at work on one of them.
  anchor.working = true;
  for (let i = 0; i < 4; i++)
    build.structures.all.set(i + 1, { id: i + 1, type: "grav_foundation", x: 100 + i * 8, y: 30, z: 100, rot: 0 });
  const lifted = add("storage", 100, 100);
  lifted.y = 30;
  expect(check()).not.toContain("levitation"); // standing there, idle
  lifted.working = true;
  anchor.working = false;
  expect(check()).not.toContain("levitation"); // the anchor lost power: nothing is held
  anchor.working = true;
  expect(check()).toContain("levitation");
  const receiver = add("grav_coupler", 140);
  expect(check()).not.toContain("grav_logistics");
  receiver.stored = 4; // a partner delivered
  expect(check()).toContain("grav_logistics");
  forge.recipe = "warp_engine";
  expect(check()).not.toContain("warp");
  forge.output = { warp_engine: 1 };
  expect(check().sort()).toEqual(GRAVITY_PHASE.objectives.map((o) => o.id).sort());
  expect(campaign.launch(p, nexus)).not.toBeNull(); // cargo missing
  Object.assign(p.inventory, GRAVITY_PHASE.cargo);
  campaign.handle(p, { t: "phase_deliver", nexusId: nexus.id });
  expect(campaign.state.cargo).toEqual(GRAVITY_PHASE.cargo);
  expect([transitStage(campaign.state), stationStage(campaign.state)]).toEqual([1, 4]); // scaffolds up, no ship yet
  expect(campaign.launch(p, nexus)).toBeNull();
  expect(heard).toContainEqual({ t: "phaseLaunched", phase: 7, nexusId: nexus.id, by: "P1" });
  expect(heard).toContainEqual({ t: "comms", text: LAUNCHED[7]! });
  expect(LAUNCHED[7]).toContain("abandonar la superficie"); // the bridge to what comes next
  campaign.handle(p, { t: "phase_begin", nexusId: nexus.id });
  expect([campaign.state.phase, campaign.state.completed, LAST_EXPANSION]).toEqual([8, false, 9]); // orbital exploration follows the launch
  expect([transitStage(campaign.state), stationStage(campaign.state)]).toEqual([2, 4]); // the ship is docked
  expect([4, 5, 6].map((phase) => transitStage({ phase, completed: true }))).toEqual([0, 0, 0]);
});

test("SQLite keeps phase 7, the gravity tech, each machine's settings and the floating decks", () => {
  const db = new RoomStore(":memory:");
  const first = createRoom("ingravida", db, { sandbox: false });
  first.room.save();
  first.room.dispose();
  const save = db.load("ingravida")!;
  const at = { id: 1, x: 30, z: 0, rot: 0, hue: 0, node: null };
  save.campaign = {
    phase: 7,
    done: ["graviton"],
    flags: [],
    cargo: { warp_engine: 2, grav_coil: 9 },
    completed: false,
  };
  save.tech = { ...freshTech(), unlocked: ["physics", "energy", "gravity"] };
  save.machines = [
    { ...blankMachine({ ...at, type: "gravity_field" }), field: 2, reach: 24 },
    { ...blankMachine({ ...at, type: "grav_coupler", id: 2, x: 60 }), droneMode: "receive", channel: 4, stored: 17 },
    { ...blankMachine({ ...at, type: "field_forge", id: 3, x: 90 }), recipe: "antigrav_core", input: { grav_coil: 2 } },
    // Settings a broken or tampered save could carry come back safe.
    { ...blankMachine({ ...at, type: "gravity_field", id: 4, x: 120 }), field: 9 as 1, reach: 500 },
    { ...blankMachine({ ...at, type: "grav_coupler", id: 5, x: 150 }), channel: 40, partner: 77 },
  ];
  save.structures = [[1, "grav_foundation", 200, 31, 200, 0]];
  db.save("ingravida", save);
  const loaded = createRoom("ingravida", db, { sandbox: false });
  const welcome = loaded.join("Ana").last("welcome")!;
  expect(welcome.campaign).toEqual({ ...save.campaign, industryPending: true });
  expect(welcome.tech.unlocked).toEqual(expect.arrayContaining(["gravity"]));
  expect(welcome.machines.map((m) => [m.type, m.field, m.reach, m.droneMode, m.channel, m.stored, m.recipe])).toEqual([
    ["gravity_field", 2, 24, undefined, undefined, 0, null],
    ["grav_coupler", undefined, undefined, "receive", 4, 17, null],
    ["field_forge", undefined, undefined, undefined, undefined, 0, "antigrav_core"],
    ["gravity_field", 0, 32, undefined, undefined, 0, null],
    ["grav_coupler", undefined, undefined, "send", 1, 0, null],
  ]);
  expect(welcome.machines[2]?.input).toEqual({ grav_coil: 2 });
  expect(welcome.machines[4]?.partner).toBeNull(); // found again on the first tick, never trusted from disk
  expect(welcome.structures).toEqual([{ id: 1, type: "grav_foundation", x: 200, y: 31, z: 200, rot: 0 }]);
  loaded.room.save();
  loaded.room.dispose();
  expect(db.load("ingravida")?.campaign).toEqual(save.campaign); // rejoining and saving again changes nothing
  db.close();
});

test("older saves keep their campaign, and phase 7 cargo is clamped to what the contract takes", () => {
  expect(sanitizeCampaign({ phase: 6, completed: true })).toMatchObject({ phase: 6, completed: true });
  expect(sanitizeCampaign({ phase: 7, done: ["warp", "plasma"] })).toMatchObject({ phase: 7, done: ["warp"] });
  expect(sanitizeCampaign({ phase: 7, cargo: { warp_engine: 99, coal: 5 } }).cargo).toEqual({ warp_engine: 4 });
  expect(sanitizeCampaign({ phase: 9 }).phase).toBe(9); // Proyecto Horizonte (G8)
  expect(sanitizeCampaign({ phase: 10 }).phase).toBe(4);
});
