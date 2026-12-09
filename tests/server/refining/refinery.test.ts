import { expect, test } from "bun:test";
import { freshTech } from "../../../src/shared/data/tech";
import type { MachineState } from "../../../src/shared/net/protocol";
import { buildRig } from "../../support/buildRig";
import { powered, run } from "../../support/refineRig";

/** A powered refinery next to the player, the research given (none: everything allowed). */
function refinery(inventory: Record<string, number> = {}, tech?: ReturnType<typeof freshTech>) {
  const research = tech && { state: tech, needs: () => 0, deliver: () => false, contribute: () => 0 };
  const rig = buildRig(inventory, research);
  const r = rig.build.machines.add("refinery", 4, 0, 0, 0, null);
  powered(rig.build, r);
  const use = (op: "recipe" | "load" | "take", extra: { recipe?: string; item?: "coal" } = {}) =>
    rig.build.handle(rig.p, { t: "machine", id: r.id, op, ...extra });
  return { ...rig, r, use };
}

const reason = (sent: { t: string }[]) => (sent.filter((m) => m.t === "built").at(-1) as { reason?: string })?.reason;

test("washing ore with water gives half again as many ingots: 10 ferrite ore + 10 L → 15 ingots", () => {
  const { build, r, use } = refinery();
  use("recipe", { recipe: "ferrite_wash" });
  expect([r.recipe, r.fluid]).toEqual(["ferrite_wash", "water"]);
  Object.assign(r, { water: 30, input: { ferrite_ore: 10 } });
  run(build, 21); // 5 cycles of 4 s
  expect([r.output, r.input.ferrite_ore, Math.round(r.water)]).toEqual([{ ferrite_ingot: 15 }, 0, 20]);
});

test("gas turns coal into polymer; without the gas the refinery waits", () => {
  const { build, r, use } = refinery({ coal: 4 });
  use("recipe", { recipe: "polymer" });
  use("load", { item: "coal" });
  run(build, 10);
  expect([r.input.coal, r.output, r.working]).toEqual([4, {}, false]); // no gas yet
  r.water = 30; // its tank full of gas (a collector would pipe it in)
  run(build, 9);
  expect([r.input.coal, r.output.polymer, Math.round(r.water)]).toEqual([0, 4, 24]);
});

test("fuel rods need Energía Nuclear: uranium ore + gas → rods once it is researched", () => {
  const tech = freshTech();
  const { build, r, use, sent } = refinery({}, tech);
  use("recipe", { recipe: "fuel_rod" });
  expect([r.recipe, reason(sent)]).toEqual([null, "Barra nuclear: necesita Energía Nuclear"]);
  tech.unlocked.push("refining", "nuclear");
  use("recipe", { recipe: "fuel_rod" });
  Object.assign(r, { water: 30, input: { uranium_ore: 6 } });
  run(build, 17); // 2 cycles of 8 s, 4 L of gas each
  expect([r.recipe, r.output, Math.round(r.water)]).toEqual(["fuel_rod", { fuel_rod: 2 }, 22]);
});

test("a refinery piped to water refuses a gas recipe; switching fluid empties its tank", () => {
  const { build, r, use, sent } = refinery();
  use("recipe", { recipe: "copper_wash" });
  r.water = 12;
  const pump: MachineState = build.machines.add("pump", 4, -20, 0, 0, null);
  const pipe = build.pipes.add(pump.id, r.id, 15, 8);
  use("recipe", { recipe: "polymer" });
  expect([r.recipe, reason(sent)]).toEqual([
    "copper_wash",
    "La tubería lleva Agua: esta receta necesita Gas estrático",
  ]);
  build.pipes.remove(pipe.id);
  use("recipe", { recipe: "polymer" });
  expect([r.recipe, r.fluid, r.water]).toEqual(["polymer", "gas", 0]);
});
