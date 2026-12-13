import { expect, test } from "bun:test";
import { freshCampaign, PHASES, phaseDef } from "../../../src/shared/campaign/phases";
import { nextStep, type StepState } from "../../../src/shared/codex/nextStep";
import { freshTech } from "../../../src/shared/data/tech";

function state(): StepState {
  return { campaign: freshCampaign(), tech: freshTech(), inventory: {}, gear: { face: null }, machines: [] };
}
test("phase 7 guidance includes all four held decks and a running machine", () => {
  const s = state();
  s.campaign.phase = 7;
  s.campaign.done = ["graviton", "field"];
  s.machines = [{ type: "grav_anchor" }];
  expect(nextStep(s)).toMatch(/4 cimientos.*máquina en marcha/);
  expect(phaseDef(s.campaign).objectives.find((o) => o.id === "levitation")?.hint).toContain("4 cimientos");
});
test("smelt_nexus and first_belt follow local kits, shared machines and research", () => {
  const s = state();
  s.campaign.done = ["recon", "first_power"];
  expect(nextStep(s)).toMatch(/1\/2.*Fundidora/);
  s.inventory.smelter = 1;
  expect(nextStep(s)).toContain("Inventario");
  s.machines = [{ type: "smelter" }];
  expect(nextStep(s)).toMatch(/2\/2.*Nexo/);
  s.campaign.done.push("smelt_nexus");
  s.machines = [...s.machines, { type: "nexus", x: 50, z: 0 }];
  s.player = { x: 0, z: 0 };
  expect(nextStep(s)).toMatch(/1\/2.*Logística básica.*brújula/);
  s.tech.unlocked.push("logistics");
  expect(nextStep(s)).toMatch(/2\/2.*Cintas/);
});
test("toxic checks equipped protection and the extractor's ore", () => {
  const s = state();
  s.campaign.phase = 2;
  s.campaign.done = ["compound", "steam"];
  s.inventory.respirator = 1;
  expect(nextStep(s)).toMatch(/1\/3.*Respirador/);
  s.gear.face = "respirator";
  s.machines = [{ type: "extractor", ore: "copper_ore" }];
  expect(nextStep(s)).toMatch(/2\/3.*Titanio/);
  s.machines = [{ type: "extractor", ore: "titanium_ore" }];
  expect(nextStep(s)).toMatch(/3\/3.*Colector de gas/);
  s.tech.unlocked.push("refining");
  expect(nextStep(s)).toContain("humo verde");
  s.machines = [...s.machines, { type: "gas_collector" }];
  expect(nextStep(s)).toContain("tubería");
});
test("phase cargo and launch are distinct steps in every phase", () => {
  const s = state();
  s.machines = [{ type: "nexus" }];
  for (const phase of PHASES) {
    s.campaign.phase = phase.n;
    s.campaign.cargo = {};
    s.campaign.done = [];
    for (const o of phase.objectives) {
      expect(nextStep(s).length).toBeGreaterThan(8);
      s.campaign.done.push(o.id);
    }
    expect(nextStep(s)).toContain("Entrega");
    s.campaign.cargo = { ...phaseDef(s.campaign).cargo };
    expect(nextStep(s)).toContain("lanzar");
  }
  s.campaign.completed = true;
  expect(nextStep(s)).toBe("");
});
test("steam needs a connected pipe, integrated logistics needs both modes", () => {
  const s = state();
  s.campaign.phase = 2;
  s.campaign.done = ["compound"];
  s.machines = [
    { id: 1, type: "pump" },
    { id: 2, type: "turbine" },
  ];
  expect(nextStep(s)).toContain("tuberías");
  s.pipes = [{ a: 1, b: 2, id: 1, cost: 1 }];
  expect(nextStep(s)).toContain("combustible");
  s.campaign.phase = 4;
  s.campaign.done = ["fission"];
  s.tech = freshTech(true);
  s.machines = [
    { type: "drone_port", droneMode: "send", channel: 1, hasDrone: true },
    { type: "drone_port", droneMode: "receive", channel: 1 },
  ];
  expect(nextStep(s)).toContain("estaciones");
  s.train = true;
  s.machines = [];
  expect(nextStep(s)).toContain("Puertos");
});
