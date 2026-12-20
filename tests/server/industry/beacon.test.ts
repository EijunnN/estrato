import { expect, test } from "bun:test";
import { through } from "../../../src/shared/industry/contracts";
import { cycleOf } from "../../../src/shared/rules/production";
import { campaignRig } from "../../support/campaignRig";

test("the Beacon sustains all five production quotas for ten minutes with 64 powered makers", () => {
  const { campaign, build } = campaignRig();
  const sim = build.machines;
  sim.industry.load({ step: through(8) });
  campaign.load({ phase: 9 });
  // Isolate plant throughput. Supply inputs and collect outputs outside the transport simulation.
  const plant = Array.from({ length: 64 }, (_, i) => {
    const recipe =
      i < 20 ? "circuit" : i < 44 ? "steel_beam" : i < 52 ? "polymer" : i < 58 ? "quantum_cpu" : "orbital_module";
    const m = sim.add(i < 44 ? "assembler" : i < 52 ? "refinery" : "manufacturer", i * 12, 12, 0, 0, null);
    m.recipe = recipe;
    const g = sim.add("generator", i * 12, 24, 0, 0, null);
    g.fuel.coal = 200;
    sim.addCable(g.id, m.id, 1);
    return { m, cycle: cycleOf(m)! };
  });
  for (let minute = 0; minute < 10; minute++) {
    for (let second = 0; second < 60; second++) {
      for (const { m, cycle } of plant) {
        for (const [item, n] of cycle.uses) m.input[item] = n * 2;
        if (cycle.fluid) m.water = cycle.fluid[1] * 2;
        m.output = {};
      }
      sim.tick(1);
      sim.industry.tick(1, () => {});
    }
    const r = sim.industry.report();
    expect(r.running).toBe(64);
    expect(r.streak).toBe(minute + 1);
  }
  expect(sim.industry.save().certified).toBe(true);
  campaign.check();
  expect(campaign.state.industryPending).toBe(true); // the freight and Nexus deliveries are still outstanding
});
