import { expect, test } from "bun:test";
import { colonyBadge, LAST_PHASE, PHASES } from "../../../src/shared/campaign/phases";
import { through } from "../../../src/shared/industry/contracts";
import type { Inventory } from "../../../src/shared/net/protocol";
import { campaignRig } from "../../support/campaignRig";

/** Every objective of the phase in play counted as met (detection has its own tests). */
const meetAll = (c: ReturnType<typeof campaignRig>["campaign"]) =>
  c.state.done.push(...PHASES[c.state.phase - 1]!.objectives.map((o) => o.id));

test("a launch is refused until the objectives are met and the cargo is full", () => {
  const { build, p, campaign, heard } = campaignRig({ ferrite_ingot: 60, copper_ingot: 39 });
  const nexus = build.machines.add("nexus", 3, 0, 0, 30, null);
  const launch = () => campaign.handle(p, { t: "phase_launch", nexusId: nexus.id });
  launch();
  expect(heard.at(-1)).toEqual({ t: "built", ok: false, reason: "Faltan objetivos operativos de la fase" });
  meetAll(campaign);
  campaign.handle(p, { t: "phase_deliver", nexusId: nexus.id });
  launch(); // 99 of 100
  expect(heard.at(-1)).toEqual({ t: "built", ok: false, reason: "El cargamento de fase no está completo" });
  expect(campaign.state.phase).toBe(1);
  expect(heard.some((m) => m.t === "phaseLaunched")).toBe(false);
});

test("a ready phase launches: everyone hears phaseLaunched and the next phase begins, keeping the deeds", () => {
  const { build, p, campaign, heard } = campaignRig({ ferrite_ingot: 60, copper_ingot: 40 });
  const nexus = build.machines.add("nexus", 3, 0, 0, 30, null);
  campaign.state.flags.push("scan");
  meetAll(campaign);
  campaign.handle(p, { t: "phase_deliver", nexusId: nexus.id });
  expect(heard.filter((m) => m.t === "comms").at(-1)?.t).toBe("comms");
  campaign.handle(p, { t: "phase_launch", nexusId: nexus.id });
  expect(heard).toContainEqual({ t: "phaseLaunched", phase: 1, nexusId: nexus.id, by: "P1" });
  expect(campaign.state).toMatchObject({ phase: 2, done: [], cargo: {}, flags: ["scan"], completed: false });
  expect(heard.at(-1)).toMatchObject({ t: "campaign", campaign: { phase: 2 } });
});

test("four phases launched in turn complete the campaign; play goes on and nothing more launches", () => {
  const { build, p, campaign, heard } = campaignRig();
  const nexus = build.machines.add("nexus", 3, 0, 0, 30, null);
  for (let phase = 1; phase <= LAST_PHASE; phase++) {
    expect(campaign.state.phase).toBe(phase);
    meetAll(campaign);
    Object.assign(p.inventory, PHASES[phase - 1]!.cargo as Inventory);
    campaign.handle(p, { t: "phase_deliver", nexusId: nexus.id });
    if (phase >= 3) {
      expect(campaign.launch(p, nexus)).not.toBeNull();
      expect(build.machines.industry.report().active).toBe(true);
      build.machines.industry.load({ step: through(phase) });
    }
    campaign.handle(p, { t: "phase_launch", nexusId: nexus.id });
    expect(heard).toContainEqual({ t: "phaseLaunched", phase, nexusId: nexus.id, by: "P1" });
  }
  expect(campaign.state).toMatchObject({ phase: LAST_PHASE, completed: true });
  expect(colonyBadge()).toBe("COLONIA ESTRATO OPERATIVA");
  campaign.handle(p, { t: "phase_launch", nexusId: nexus.id });
  expect(heard.at(-1)).toEqual({ t: "built", ok: false, reason: "La campaña ya está completada" });
  expect(campaign.needs("heavy_frame")).toBe(0);
});

test("objectives are detected from the room as it runs, latched, and announced by Orbital Control", () => {
  const { build, p, campaign, heard, run } = campaignRig({ ferrite_ore: 2, branches: 1 });
  run(1.2);
  expect(campaign.state.done).toEqual([]); // ferrite and branches, but nobody has scanned yet
  expect(campaign.state.flags).toEqual(expect.arrayContaining(["ferrite", "branches"]));
  campaign.handle(p, { t: "scanned" });
  expect(campaign.state.flags).toContain("scan");
  run(1.2);
  expect(campaign.state.done).toEqual(["recon"]);
  build.machines.add("smelter", 3, 0, 0, 30, null);
  const nexus = build.machines.add("nexus", 20, 0, 0, 30, null);
  run(1.2);
  expect(campaign.state.done).toEqual(["recon", "smelt_nexus"]);
  build.machines.remove(nexus.id);
  run(1.2);
  expect(campaign.state.done).toContain("smelt_nexus"); // met once, met for good
  expect(heard.filter((m) => m.t === "comms").length).toBeGreaterThanOrEqual(2);
});
