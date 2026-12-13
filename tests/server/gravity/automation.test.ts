import { expect, test } from "bun:test";
import { GravitySystem } from "../../../src/server/gravity/GravitySystem";
import { wantsPower } from "../../../src/server/machines/consumers";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { diagnosis } from "../../../src/shared/control/status";
import type { MachineType } from "../../../src/shared/data/machines";
import { networkStats } from "../../../src/shared/rules/network";
import { campaignRig } from "../../support/campaignRig";

test("phase 7 remembers the motor even if the belt empties the forge on its production tick", () => {
  const { build, campaign, run } = campaignRig();
  campaign.load({ phase: 7 });
  const sim = build.machines;
  const forge = sim.add("field_forge", 0, 0, 0, 0, null);
  const store = sim.add("storage", 10, 0, 0, 0, null);
  const plant = sim.add("fusion", 20, 0, 0, 0, null);
  plant.burn = 10000;
  plant.water = 100;
  sim.addCable(plant.id, forge.id, 1);
  forge.recipe = "warp_engine";
  forge.input = { antigrav_core: 2, antimatter: 2, helium3: 4 };
  forge.progress = 0.99;
  build.belts.add({ from: forge.id, to: store.id, fromPort: 3, toPort: 0 }, 8, 4, 3);
  run(0.1);
  expect(campaign.state.done).not.toContain("warp");
  run(0.5);
  expect(forge.output.warp_engine ?? 0).toBe(0);
  expect(campaign.state.done).toContain("warp");
  expect(campaign.state.done).not.toContain("grav_logistics");
  run(5);
  expect(store.items.warp_engine).toBe(1);
  expect(campaign.state.done.sort()).toEqual(["grav_logistics", "warp"]);
});

for (const tier of [1, 2, 3] as const) {
  test(`only a conduit delivery to a merger earns gravity logistics (tier ${tier})`, () => {
    const { build, campaign, run } = campaignRig();
    campaign.load({ phase: 7 });
    const store = build.machines.add("storage", 0, 0, 0, 0, null);
    const merger = build.machines.add("merger", 8, 0, 0, 0, null);
    build.belts.add({ from: store.id, to: merger.id, fromPort: 1, toPort: 0 }, 6, 3, tier);
    run(1);
    expect(campaign.state.done).toEqual([]);
    store.items.coal = 1;
    run(6);
    expect(merger.items.coal).toBe(1);
    expect(campaign.state.done).toEqual(tier === 3 ? ["grav_logistics"] : []);
  });
}

test("loss of lift isolates power equipment and preserves reserves until the anchor recovers", () => {
  const sim = new MachineSim();
  const add = (type: MachineType, x: number) => sim.add(type, x, 0, 0, 0, null);
  const anchor = add("grav_anchor", -10);
  const [plant, panel, battery, light] = [add("fusion", 0), add("solar", 8), add("battery", 16), add("floodlight", 24)];
  const deck = [plant, panel, battery, light];
  const load = add("floodlight", 40);
  const gravity = new GravitySystem(
    () => sim,
    () =>
      deck.map((m) => ({
        id: m.id,
        type: "grav_foundation" as const,
        x: m.x,
        y: 12,
        z: 0,
        rot: 0,
      })),
  );
  for (const m of deck) {
    m.y = 12;
    sim.addCable(m.id, load.id, 1);
  }
  plant.burn = 100;
  plant.water = 50;
  battery.charge = 20;
  const tick = (held: boolean) => {
    anchor.working = held;
    gravity.tick(1);
    sim.tick(0.1);
  };
  tick(true);
  expect(load.working && light.working).toBeTrue();
  const reserves = () => [plant.burn, plant.water, battery.charge];
  const before = reserves();
  tick(false);
  expect(reserves()).toEqual(before);
  expect([load.working, wantsPower(light), battery.powered, panel.powered, plant.powered]).toEqual(
    Array(5).fill(false),
  );
  expect([battery.flow, panel.flow, plant.load, networkStats(deck).capacityKW]).toEqual([0, 0, 0, 0]);
  expect(diagnosis(plant)).toContain("anclaje");
  const backup = add("generator", 50);
  backup.burn = 10;
  sim.addCable(backup.id, load.id, 1);
  tick(false);
  expect(load.working).toBeTrue();
  expect(reserves()).toEqual(before);
  tick(true);
  expect(light.working && battery.powered && panel.powered && plant.powered).toBeTrue();
});
