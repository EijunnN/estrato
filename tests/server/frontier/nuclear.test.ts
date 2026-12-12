import { expect, test } from "bun:test";
import { takeOne, takesKind } from "../../../src/server/belts/beltIo";
import { HazardSystem } from "../../../src/server/survival/HazardSystem";
import { diagnosis } from "../../../src/shared/control/status";
import { ITEMS } from "../../../src/shared/data/items";
import { REFINING } from "../../../src/shared/data/production/refining";
import { WASTE } from "../../../src/shared/refining/machines";
import { BYPRODUCT_ROOM, cycleOf } from "../../../src/shared/rules/production";
import { frontierRig } from "./rig";

/** A reactor with rods and cooling water running four drills (kept wanting power). */
function plant() {
  const rig = frontierRig({ sandbox: true });
  const r = rig.add("reactor", 6, 0, { fuel: { fuel_rod: 3 }, water: 60 });
  const drills = [0, 1, 2, 3].map((i) => rig.add("extractor", 100 + i * 7, 100));
  for (const d of drills) rig.build.machines.addCable(r.id, d.id, 1);
  const keep = () => {
    for (const d of drills) d.stored = 0;
    r.water = 60;
  };
  return { ...rig, r, drills, keep };
}

test("every rod a reactor burns out leaves one nuclear waste in its vault, which belts and hands take out", () => {
  const { r, run, keep, join, build } = plant();
  run(0.5, keep);
  expect([r.fuel.fuel_rod, r.output.nuclear_waste ?? 0]).toEqual([2, 0]);
  r.burn = 0.05; // the rod is nearly spent
  run(1, keep);
  expect([r.fuel.fuel_rod, r.output.nuclear_waste, r.working]).toEqual([1, 1, true]);
  expect(takeOne(r, () => true)).toBe("nuclear_waste");
  r.output.nuclear_waste = 5;
  const ana = join("Ana", 6, 4);
  build.handle(ana, { t: "machine", id: r.id, op: "take" });
  expect([ana.inventory.nuclear_waste, r.output.nuclear_waste ?? 0]).toEqual([5, 0]);
  expect([takesKind(r, "plutonium_rod"), takesKind(r, "nuclear_waste"), ITEMS.plutonium_rod.fuelMJ]).toEqual([
    true,
    false,
    5400,
  ]);
});

test("a full waste vault stops the reactor (Residuos llenos) until some is taken away", () => {
  const { r, run, keep, drills } = plant();
  r.output.nuclear_waste = WASTE.CAP - 1;
  run(0.5, keep);
  r.burn = 0.05;
  run(1.5, keep);
  expect([r.output.nuclear_waste, r.burn, r.fuel.fuel_rod]).toEqual([WASTE.CAP, 0, 2]); // no new rod goes in
  expect([r.working, r.powered, drills[0]?.working, diagnosis(r)]).toEqual([false, false, false, "Residuos llenos"]);
  r.output.nuclear_waste = WASTE.CAP - 8;
  run(1, keep);
  expect([r.working, r.fuel.fuel_rod, drills[0]?.working]).toEqual([true, 1, true]);
  expect(diagnosis(r)).not.toBe("Residuos llenos");
});

test("stored or carried waste glows softly: it hurts nearby without the R-7 respirator, never with it", () => {
  const { world, add, join, build } = frontierRig();
  const store = add("storage", 0, 0, { items: { nuclear_waste: 12 } });
  const hazards = new HazardSystem(
    world,
    () => {},
    () => build.machines.all.values(),
  );
  const near = join("Ana", 3, 0);
  const far = join("Leo", 12, 0);
  const masked = join("Eva", 3, 1);
  masked.gear.face = "respirator";
  const tick = (s: number) => {
    for (let t = 0; t < s; t += 0.05) hazards.tick([near, far, masked], 0.05);
  };
  tick(1);
  expect(near.hp).toBeLessThan(100);
  expect(near.hp).toBeGreaterThan(75); // soft: well under a reactor's aura
  expect([far.hp, masked.hp]).toEqual([100, 100]);
  store.items = {};
  far.inventory.nuclear_waste = 1; // in the backpack it follows you
  const before = near.hp;
  tick(1);
  expect(far.hp).toBeLessThan(100);
  expect(near.hp).toBeGreaterThan(before);
});

test("reprocessing: 4 waste + 6 L of water → a new rod and 2 slag (two outputs); slag smelts into ferrite", () => {
  const rig = frontierRig({ sandbox: true });
  const ana = rig.join("Ana", 0, 0);
  const ref = rig.add("refinery", 4, 0);
  rig.feed(ref);
  rig.build.handle(ana, { t: "machine", id: ref.id, op: "recipe", recipe: "waste_reprocess" });
  expect([ref.recipe, ref.fluid, takesKind(ref, "nuclear_waste"), takesKind(ref, "coal")]).toEqual([
    "waste_reprocess",
    "water",
    true,
    false,
  ]);
  Object.assign(ref, { water: 30, input: { nuclear_waste: 8 } });
  const cycle = cycleOf(ref);
  rig.run((cycle?.seconds ?? 0) * 2 + 1);
  expect([ref.output, ref.input.nuclear_waste, Math.round(ref.water)]).toEqual([{ fuel_rod: 2, slag: 4 }, 0, 18]);
  const smelter = rig.add("smelter", -6, 0);
  rig.feed(smelter);
  rig.build.handle(ana, { t: "machine", id: smelter.id, op: "recipe", recipe: "slag_ingot" });
  smelter.input = { slag: 4 };
  rig.run(7);
  expect(smelter.output).toEqual({ ferrite_ingot: 2 });
});

test("a full by-product pauses the machine (Salida secundaria llena); one-output recipes know nothing of it", () => {
  const rig = frontierRig({ sandbox: true });
  const ref = rig.add("refinery", 4, 0, { recipe: "waste_reprocess", fluid: "water", water: 30 });
  rig.feed(ref);
  ref.input = { nuclear_waste: 8 };
  ref.output = { slag: BYPRODUCT_ROOM };
  rig.run(12);
  expect([ref.output, ref.input.nuclear_waste, ref.working, diagnosis(ref)]).toEqual([
    { slag: BYPRODUCT_ROOM },
    8,
    false,
    "Salida secundaria llena",
  ]);
  ref.output.slag = 0; // a belt carried it off
  rig.run(13);
  expect(ref.output).toEqual({ slag: 2, fuel_rod: 1 });
  const old = REFINING.filter((r) => !r.alt && r.id !== "waste_reprocess");
  expect(old.length).toBeGreaterThanOrEqual(5);
  for (const r of old)
    expect([r.extra, r.input2, cycleOf({ type: "refinery", recipe: r.id })?.extra]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  // Acero por Refinería: two solid ingredients, each with its own room, and slag on the side.
  const steel = rig.add("refinery", 30, 0, { recipe: "steel_refined", fluid: "water", water: 30 });
  rig.feed(steel);
  expect(["ferrite_ore", "coal", "copper_ore"].map((i) => takesKind(steel, i as never))).toEqual([true, true, false]);
  steel.input = { ferrite_ore: 3, coal: 2 };
  rig.run((cycleOf(steel)?.seconds ?? 0) + 1);
  expect(steel.output).toEqual({ steel_beam: 3, slag: 1 });
});
