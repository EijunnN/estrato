import { expect, test } from "bun:test";
import type { CapsuleSite } from "../../../src/shared/capsules/sites";
import { frontierRig } from "./rig";

/** A capsule of `kind`, a pole next to it and a generator (240 kW) with `logs` cabled to the pole. */
function wreck(kind: CapsuleSite["kind"], logs = 40) {
  const rig = frontierRig();
  const site = rig.frontier.capsules.sites.list.find((c) => c.kind === kind);
  if (!site) throw new Error(`no ${kind} capsule`);
  const ana = rig.join("Ana", site.x + 2, site.z, { ...site.parts });
  const pole = rig.add("pole", site.x + 6, site.z);
  const gen = rig.feed(pole, logs);
  const say = (t: "capsule_give" | "capsule_power") => rig.frontier.handle(ana, { t, id: site.id } as never);
  const state = () => rig.frontier.capsules.state(site.id);
  return { ...rig, site, ana, pole, gen, say, state };
}

test("a power capsule opens after its socket is fed its kW for its seconds: a real load on the network", () => {
  const { site, gen, pole, say, state, run, last, build } = wreck("power");
  run(1);
  expect(gen.flow ?? 0).toBe(0); // nothing asks for power yet
  say("capsule_give");
  expect(last("capsule_result")?.reason).toContain("necesita energía");
  say("capsule_power");
  expect(state().link).toBe(pole.id);
  run(1);
  expect(state()).toMatchObject({ fed: true, open: false });
  expect(state().charge).toBeCloseTo(1, 1);
  expect(build.machines.loads.get(pole.id)).toBe(site.kw);
  expect(gen.burn + (gen.fuel.logs ?? 0)).toBeGreaterThan(0);
  expect(gen.working).toBe(true); // the generator burns for the capsule alone
  run(site.seconds);
  expect(state().open).toBe(true);
  expect(state().offer.length).toBe(3);
  expect([state().link, build.machines.loads.size]).toEqual([undefined, 0]); // unplugged: the load is gone
});

test("without enough power the charge drains instead of growing; with no pole in reach it cannot be plugged", () => {
  const { say, state, run, gen, build, pole, site, last } = wreck("power", 0);
  say("capsule_power");
  run(2);
  expect(state()).toMatchObject({ fed: false, charge: 0, open: false });
  gen.fuel.logs = 40;
  run(2);
  expect(state().charge).toBeGreaterThan(1.5);
  const had = state().charge;
  gen.fuel = {};
  gen.burn = 0;
  run(1);
  expect(state().charge).toBeLessThan(had);
  say("capsule_power"); // again: unplug
  expect(state().link).toBeUndefined();
  for (const c of build.machines.cablesOf(pole.id)) build.machines.removeCable(c.id);
  build.machines.remove(pole.id);
  say("capsule_power");
  expect(last("capsule_result")?.reason).toContain(`menos de 16 m`);
  expect(site.kw).toBeGreaterThanOrEqual(60);
});

test("a capsule that asks for both opens only once it has its parts and its charge, in any order", () => {
  const { site, say, state, run, ana } = wreck("both");
  say("capsule_power");
  run(site.seconds + 0.5);
  expect(state().open).toBe(false);
  expect(state().charge).toBeCloseTo(site.seconds, 3);
  say("capsule_power");
  expect(state().link).toBeUndefined(); // already charged: nothing to plug
  say("capsule_give");
  expect(state().open).toBe(true);
  expect(Object.values(ana.inventory).every((n) => n === 0)).toBe(true);
});

test("when every recipe is unlocked a black box gives a Stratic Core instead", () => {
  const { frontier, site, say, ana, state } = wreck("both");
  for (const id of ["steel_refined", "polymer_catalyzed", "titanium_flux", "plutonium_rod"])
    frontier.capsules.alts.add(id);
  for (const id of ["circuit_titanium", "power_cell_compact", "heavy_frame_cast", "quantum_cpu_optimized"])
    frontier.capsules.alts.add(id);
  state().charge = site.seconds;
  say("capsule_give");
  expect(state()).toMatchObject({ open: true, offer: [] });
  frontier.handle(ana, { t: "capsule_pick", id: site.id, recipe: "core" } as never);
  expect([state().pick, ana.inventory.overclock_core]).toEqual(["core", 1]);
});
