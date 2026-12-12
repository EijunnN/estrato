import { expect, test } from "bun:test";
import { MACHINES, STANDBY_TYPES } from "../../../src/shared/data/machines";
import { MANUFACTURING } from "../../../src/shared/data/production/manufacturing";
import { RECIPES } from "../../../src/shared/data/recipes";
import { freshTech, TECH_BY_ID } from "../../../src/shared/data/tech";
import type { MachineState } from "../../../src/shared/net/protocol";
import { buildRig } from "../../support/buildRig";
import { powered, run } from "../../support/refineRig";

const PARTS = ["heavy_frame", "quantum_cpu", "orbital_module", "propulsion_core"] as const;

test("the four tier 3 / 4 parts have no hand recipe: only the manufacturer makes them", () => {
  for (const part of PARTS) expect(RECIPES.some((r) => r.output === part)).toBe(false);
  expect(MANUFACTURING.filter((r) => !r.alt).map((r) => r.output)).toEqual([...PARTS]);
  expect(MANUFACTURING.find((r) => r.id === "propulsion_core")?.tech).toBe("nuclear");
  const kit = RECIPES.find((r) => r.output === "manufacturer");
  expect(kit).toMatchObject({ tech: "manufacturing", category: "extraction", seconds: 9 });
  expect(kit?.inputs).toEqual({ steel_beam: 16, circuit: 12, polymer: 12, titanium_ingot: 8, power_cell: 4 });
  expect(TECH_BY_ID.manufacturing).toMatchObject({ col: 4, row: 0, requires: ["orbital_link", "refining"] });
  const def = MACHINES.manufacturer;
  expect([def.radius, def.height, def.drawKW, def.capacity, def.maxLinks]).toEqual([3.8, 6.4, 240, 60, 1]);
  expect(def.ports.map((p) => [p.kind, p.z])).toEqual([
    ["in", -1.6],
    ["in", 0],
    ["in", 1.6],
    ["out", 0],
  ]);
  expect(STANDBY_TYPES.has("manufacturer")).toBe(true);
});

/**
 * A manufacturer fed by three storages over three parallel 90° belts, its output belted (straight) into a fourth
 * storage; the room's research given.
 */
function factory(tech = freshTech(true)) {
  const research = { state: tech, needs: () => 0, deliver: () => false, contribute: () => 0 };
  const rig = buildRig({ belt: 80 }, research);
  const { build, p } = rig;
  p.state.x = 16; // beside the manufacturer, to use it from its page (and within reach of every belt end)
  const mf = build.machines.add("manufacturer", 20, 0, 0, 0, null);
  powered(build, mf);
  const feeds = [-8, 0, 8].map((z) => build.machines.add("storage", 4, z, 0, 0, null));
  const out = build.machines.add("storage", 36, 0, 0, 0, null);
  feeds.forEach((s, i) => {
    build.handle(p, { t: "belt", a: s.id, aPort: 1, b: mf.id, bPort: i, style: "straight" });
  });
  build.handle(p, { t: "belt", a: mf.id, aPort: 3, b: out.id, bPort: 0, style: "straight" });
  const use = (recipe: string) => build.handle(p, { t: "machine", id: mf.id, op: "recipe", recipe });
  return { ...rig, mf, feeds, out, use };
}

const reason = (sent: { t: string }[]) => (sent.filter((m) => m.t === "built").at(-1) as { reason?: string })?.reason;

/** Stock each feeding storage with `cycles` cycles of the recipe's ingredients (in mouth order). */
function stock(feeds: MachineState[], recipe: string, cycles: number) {
  const r = MANUFACTURING.find((x) => x.id === recipe);
  feeds.forEach((s, i) => {
    const need = r?.inputs[i];
    s.items = need ? { [need.item]: need.count * cycles } : {};
  });
}

test("three 90° belts feed a manufacturer that makes every part; propulsion cores wait for Energía Nuclear", () => {
  const tech = freshTech();
  tech.unlocked.push("manufacturing");
  const { build, sent, feeds, out, mf, use } = factory(tech);
  const laid = [...build.belts.all.values()];
  expect(laid.map((b) => b.style)).toEqual(["straight", "straight", "straight", "straight"]);
  for (const recipe of ["heavy_frame", "quantum_cpu", "orbital_module"]) {
    use(recipe);
    stock(feeds, recipe, 2);
    run(build, 60);
    expect([recipe, out.items[recipe as keyof typeof out.items]]).toEqual([recipe, 2]);
  }
  use("propulsion_core");
  expect([mf.recipe, reason(sent)]).toEqual(["orbital_module", "Núcleo de propulsión: necesita Energía Nuclear"]);
  tech.unlocked.push("nuclear");
  use("propulsion_core");
  stock(feeds, "propulsion_core", 1);
  run(build, 50);
  expect([mf.recipe, out.items.propulsion_core]).toEqual(["propulsion_core", 1]);
});

test("its mouths take only what the chosen recipe needs: anything else stays in the storage", () => {
  const { build, feeds, mf, use } = factory();
  use("heavy_frame");
  for (const s of feeds) s.items = { coal: 10, circuit: 5 };
  run(build, 20);
  expect([mf.input, feeds.map((s) => s.items.coal)]).toEqual([{}, [10, 10, 10]]);
});

test("copying a recipe: the manufacturer runs on hand-loaded ingredients too, and gives them back on a change", () => {
  const { build, p, mf, use } = factory();
  p.inventory = { steel_beam: 3, titanium_ingot: 2, polymer: 2 };
  use("heavy_frame");
  for (const item of ["steel_beam", "titanium_ingot", "polymer"] as const)
    build.handle(p, { t: "machine", id: mf.id, op: "load", item });
  expect(mf.input).toEqual({ steel_beam: 3, titanium_ingot: 2, polymer: 2 });
  use("quantum_cpu");
  expect([mf.input, p.inventory.steel_beam]).toEqual([{}, 3]);
});
