import { expect, test } from "bun:test";
import { PHASES } from "../../../src/shared/campaign/phases";
import { campaignRig } from "../../support/campaignRig";

test("the phase cargo is handed in at a nexus: one item or everything, only what it still needs", () => {
  const { build, p, campaign, heard } = campaignRig({ ferrite_ingot: 70, copper_ingot: 10, coal: 5 });
  const nexus = build.machines.add("nexus", 3, 0, 0, 30, null);
  campaign.handle(p, { t: "phase_deliver", nexusId: nexus.id, item: "copper_ingot" });
  expect(campaign.state.cargo).toEqual({ copper_ingot: 10 });
  expect(p.inventory.copper_ingot).toBe(0);
  campaign.handle(p, { t: "phase_deliver", nexusId: nexus.id });
  expect(campaign.state.cargo).toEqual({ copper_ingot: 10, ferrite_ingot: 60 });
  expect(p.inventory).toMatchObject({ ferrite_ingot: 10, coal: 5 }); // the surplus and the rest stay with the player
  campaign.handle(p, { t: "phase_deliver", nexusId: nexus.id, item: "coal" });
  expect(heard.at(-1)).toEqual({ t: "built", ok: false, reason: "El cargamento no necesita Carbón o no llevas" });
  expect(heard.some((m) => m.t === "campaign" && m.campaign.cargo.ferrite_ingot === 60)).toBe(true);
});

test("a nexus out of reach or a machine that is not one refuses the delivery", () => {
  const { build, p, campaign, heard } = campaignRig({ ferrite_ingot: 10 });
  const far = build.machines.add("nexus", 40, 0, 0, 30, null);
  const smelter = build.machines.add("smelter", 3, 0, 0, 30, null);
  for (const nexusId of [far.id, smelter.id, 999]) {
    campaign.handle(p, { t: "phase_deliver", nexusId });
    expect(heard.at(-1)).toEqual({ t: "built", ok: false, reason: "Acércate a un Nexo de investigación" });
  }
  expect(campaign.state.cargo).toEqual({});
});

test("belts into a nexus feed the research first and then the phase cargo", () => {
  const { build, p, tech, campaign, run } = campaignRig({ belt: 30 });
  tech.select("logistics"); // needs 30 ferrite ingots
  const st = build.machines.add("storage", 0, 0, 0, 30, null);
  st.items = { ferrite_ingot: 70, copper_ingot: 5, coal: 8 };
  const nexus = build.machines.add("nexus", 12, 0, 0, 30, null);
  build.handle(p, { t: "belt", a: st.id, aPort: 1, b: nexus.id, bPort: 0 });
  run(140);
  expect(tech.state.unlocked).toContain("logistics");
  expect(campaign.state.cargo).toEqual({ ferrite_ingot: 40, copper_ingot: 5 });
  expect(st.items.coal).toBe(8); // nobody needs coal: it never leaves the storage
});

test("the cargo of every phase is made of items, and each phase lists its objectives", () => {
  expect(PHASES.map((ph) => ph.objectives.length)).toEqual([4, 3, 2, 2]);
  expect(PHASES[0]!.cargo).toEqual({ ferrite_ingot: 60, copper_ingot: 40 });
  expect(PHASES[3]!.cargo).toEqual({
    ...{ orbital_module: 50, propulsion_core: 25, heavy_frame: 60, quantum_cpu: 40 },
    ...{ packed_turbofuel: 40, composite: 40 }, // G11: the launch needs a refinery behind it
  });
});
