import { expect, test } from "bun:test";
import { accept, takesKind } from "../../../src/server/belts/beltIo";
import { GravitySystem } from "../../../src/server/gravity/GravitySystem";
import { blankMachine, runConsumer, wantsPower } from "../../../src/server/machines/consumers";
import type { MachineType } from "../../../src/shared/data/machines";
import { RECIPE_BY_ID } from "../../../src/shared/data/recipes";
import { freshTech, TECH_BY_ID, techAvailable } from "../../../src/shared/data/tech";
import { GRAVITY_MACHINES } from "../../../src/shared/gravity/catalog";
import { FIELD, fieldLoad, gravityAt } from "../../../src/shared/gravity/fields";
import { FORGING } from "../../../src/shared/gravity/forge";
import { drawOf } from "../../../src/shared/overclock/overclock";
import { buildRig } from "../../support/buildRig";
import { campaignRig } from "../../support/campaignRig";
import { run } from "../../support/refineRig";

const make = (type: MachineType, more = {}) =>
  blankMachine({ type, id: 1, x: 0, z: 0, rot: 0, hue: 0, node: null, ...more });

test("the synthesizer crystallises 2 stable matter + 2 superconductors into a graviton every 10 s", () => {
  const m = make("graviton_synth");
  expect(wantsPower(m)).toBeFalse(); // nothing loaded: it asks for none of its 6 MW
  for (let i = 0; i < 5; i++) expect([accept(m, "stable_matter"), accept(m, "superconductor")]).toEqual([true, true]);
  expect([takesKind(m, "graviton"), takesKind(m, "coal"), wantsPower(m), drawOf(m)]).toEqual([
    false,
    false,
    true,
    6000,
  ]);
  runConsumer(m, 1, 9.9);
  expect(m.output.graviton).toBeUndefined();
  runConsumer(m, 1, 10.2);
  expect([m.output.graviton, m.input.stable_matter, m.input.superconductor]).toEqual([2, 1, 1]);
  runConsumer(m, 0.5, 10); // half the power, half the speed
  expect(m.output.graviton).toBe(2);
});

test("the forge makes the whole chain, each recipe from exactly what it lists", () => {
  expect(FORGING.map((r) => r.id)).toEqual(["grav_coil", "field_stabilizer", "antigrav_core", "warp_engine"]);
  const used = new Set(FORGING.flatMap((r) => r.uses.map(([item]) => item)));
  for (const item of [
    "iridium",
    "helium3",
    "superconductor",
    "quantum_core",
    "antimatter",
    "coolant",
    "quantum_cpu",
  ] as const)
    expect([item, used.has(item)]).toEqual([item, true]); // the chain leans on every earlier tier
  for (const r of FORGING) {
    const m = make("field_forge", { recipe: r.id });
    for (const [item, n] of r.uses) m.input[item] = n * 2 + 1;
    expect(takesKind(m, r.uses[0]![0])).toBeTrue();
    runConsumer(m, 1, r.seconds - 0.1);
    expect(m.output[r.id]).toBeUndefined();
    runConsumer(m, 1, r.seconds * 1.2);
    expect([r.id, m.output[r.id], ...r.uses.map(([item]) => m.input[item])]).toEqual([r.id, 2, ...r.uses.map(() => 1)]);
  }
  expect(make("field_forge").recipe).toBeNull();
  expect(wantsPower(make("field_forge"))).toBeFalse(); // no recipe, no draw
});

test("a player picks the forge's recipe, and the old ingredients come back", () => {
  const { build, p } = buildRig({ graviton: 4 });
  const forge = build.machines.add("field_forge", 4, 0, 0, 0, null);
  const pick = (recipe: string) => build.handle(p, { t: "machine", id: forge.id, op: "recipe", recipe });
  pick("fusion_cell"); // an assembler's recipe is not a forge's
  expect(forge.recipe).toBeNull();
  pick("grav_coil");
  build.handle(p, { t: "machine", id: forge.id, op: "load", item: "graviton", count: 3 });
  build.handle(p, { t: "machine", id: forge.id, op: "load", item: "coal" });
  expect([forge.recipe, forge.input, p.inventory.graviton]).toEqual(["grav_coil", { graviton: 3 }, 1]);
  pick("warp_engine");
  expect([forge.recipe, forge.input, p.inventory.graviton]).toEqual(["warp_engine", {}, 4]);
});

test("every gravity blueprint waits for the phase 7 contract, which is never researched", () => {
  const { build, p, sent } = campaignRig({ graviton_synth: 1 });
  expect(TECH_BY_ID.gravity).toMatchObject({ requires: ["energy"], cost: {} });
  expect(techAvailable({ ...freshTech(), unlocked: ["physics", "energy"] }, "gravity")).toBeFalse();
  for (const type of Object.keys(GRAVITY_MACHINES)) expect(RECIPE_BY_ID.get(type)?.tech).toBe("gravity");
  build.handle(p, { t: "build", item: "graviton_synth", x: 8, z: 0, rot: 0 });
  expect([build.machines.all.size, p.inventory.graviton_synth]).toEqual([0, 1]);
  expect(sent.at(-1)).toMatchObject({ t: "built", ok: false, reason: "Inicia la fase 7 en el Nexo" });
});

test("a field generator draws by mode and area, and bends gravity only where it reaches while it works", () => {
  const { build, p } = buildRig({});
  const field = build.machines.add("gravity_field", 6, 0, 0, 0, null);
  const gen = build.machines.add("fusion", 30, 0, 0, 0, null);
  Object.assign(gen, { fuel: { fusion_cell: 4 }, water: 100 });
  build.machines.addCable(gen.id, field.id, 3);
  const gravity = new GravitySystem(() => build.machines);
  const set = (m: object) => gravity.handle(p, { t: "gravity_set", id: field.id, ...m });
  expect([field.field, field.reach, wantsPower(field)]).toEqual([0, FIELD.DEFAULT, false]);
  run(build, 1);
  expect([field.working, gravityAt(build.machines.all.values(), 6, 4)]).toEqual([false, 1]); // normal: off, free
  set({ field: 2, reach: 32 });
  expect([field.field, field.reach, drawOf(field), fieldLoad(field)]).toEqual([2, 32, 2400, 1]);
  set({ field: 1, reach: 16 });
  expect(drawOf(field)).toBeCloseTo(2400 * 0.45 * 0.25, 5); // a quarter of the area, a gentler mode
  set({ field: 9, reach: 1000 });
  expect([field.field, field.reach]).toEqual([0, 32]); // nonsense: off, and never past its maximum
  set({ field: 2, reach: 8 });
  run(build, 1);
  const g = (x: number) => gravityAt(build.machines.all.values(), x, 0);
  expect([field.working, g(6), g(13.9), g(14.1)]).toEqual([true, 0.08, 0.08, 1]);
  gen.fuel = {};
  gen.burn = 0;
  run(build, 1);
  expect([field.working, g(6)]).toEqual([false, 1]); // no power: weight comes back
  p.state.x = 200;
  set({ field: 1 });
  expect(field.field).toBe(2); // too far away to touch it
});
