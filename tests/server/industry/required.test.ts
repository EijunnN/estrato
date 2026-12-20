import { expect, test } from "bun:test";
import { Industry } from "../../../src/server/industry/Industry";
import { phaseDef, phaseReady } from "../../../src/shared/campaign/phases";
import { campaignRig } from "../../support/campaignRig";
import { horizonRig } from "../horizon/rig";

test("a full Nexus cannot launch until the factory runs in parallel, even with ample throughput", () => {
  const { campaign, build, p, run } = campaignRig();
  const sim = build.machines,
    ledger = sim.industry;
  const nexus = sim.add("nexus", 2, 0, 0, 0, null);
  const phase = phaseDef({ phase: 3 });
  campaign.load({ phase: 3, done: phase.objectives.map((o) => o.id), cargo: phase.cargo });
  expect(ledger.report().active).toBe(true);
  for (const id of ["steel_beam", "circuit"] as const) while (ledger.needs(id)) ledger.deliver(id);
  const makers = Array.from({ length: 6 }, (_, k) => {
    const a = sim.add("assembler", k * 10, 12, 0, 0, null);
    a.recipe = k < 3 ? "steel_beam" : "circuit";
    const g = sim.add("generator", k * 10, 22, 0, 0, null);
    g.fuel.coal = 100;
    sim.addCable(g.id, a.id, 1);
    return a;
  });
  makers[5]!.standby = true;
  function minute() {
    for (let n = 0; n < 60; n++) {
      for (const m of makers) {
        m.input = { coal: 10, ferrite_ingot: 10, copper_ingot: 10 };
        m.output = {};
      }
      for (let j = 0; j < 10; j++) build.tick(0.1);
    }
    campaign.check();
  }
  minute();
  expect(ledger.report().last!.steel_beam).toBeGreaterThanOrEqual(24);
  expect(ledger.report().last!.circuit).toBeGreaterThanOrEqual(12);
  expect(ledger.save().streak).toBe(0);
  expect(campaign.launch(p, nexus)).toContain("[I]");
  makers[5]!.standby = false;
  minute();
  expect(ledger.save().streak).toBe(1);
  expect(phaseReady(campaign.state)).toBe(false);
  minute();
  expect(phaseReady(campaign.state)).toBe(true);
  expect(campaign.launch(p, nexus)).toBeNull();
  run(0.1);
  expect(ledger.save()).toMatchObject({ step: 1, active: true });
  expect(campaign.state).toMatchObject({ phase: 4, industryPending: true });
});

test("phase nine blocks commissioning before the Beacon and preserves existing projects", () => {
  const a = horizonRig("mandatory");
  try {
    a.begin();
    const s = a.crew("Eva");
    a.cmd(s, "arm", { index: 0 });
    expect(s.last("built")).toMatchObject({ ok: false, reason: expect.stringContaining("[I]") });
    expect(a.deep.state.dawn.armed).toEqual([0, 0, 0]);
  } finally {
    a.room.dispose();
  }
});

test("legacy phases are credited without discarding paid cargo or an active minute", () => {
  const i = new Industry();
  i.load(undefined, 8);
  expect(i.level).toBe(6);
  expect(i.requireProject(9)).toBe(true);
  i.running = 64;
  i.tick(44, () => {});
  const saved = i.save();
  i.load(saved, 8);
  expect(i.save()).toEqual(saved);
  i.load({ step: 1, cargo: { steel_beam: 7 } }, 8);
  expect(i.save()).toMatchObject({ step: 1, cargo: { steel_beam: 7 } });
});
