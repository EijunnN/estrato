import { expect, test } from "bun:test";
import { drillHint } from "../../../src/client/scanner/markers";
import { accept, takeOne } from "../../../src/server/belts/beltIo";
import { runConsumer, wantsPower } from "../../../src/server/machines/consumers";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { dispatch } from "../../../src/server/pipes/dispatch";
import { codexOf } from "../../../src/shared/codex/itemCodex";
import { ITEMS } from "../../../src/shared/data/items";
import { MACHINES } from "../../../src/shared/data/machines";
import { milling, millTypes, seam, seams } from "../../../src/shared/mills/cycles";
import { MILL_RECIPES } from "../../../src/shared/mills/recipes";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";

test("the seven secondary seams coexist with the original mineral, occupancy and save state", () => {
  const world = new WorldGen(5);
  const nodes = world.depositsNear(0, 0, 320);
  expect(new Set(nodes.map((d) => seam(d.id).item))).toEqual(new Set(seams));
  const d = nodes.find((d) => d.type === "coal")!;
  for (const item of ["excavator", "extractor", "extractor2", "extractor3"] as const) {
    const { build, p } = buildRig({ [item]: 2 });
    Object.assign(p.state, { x: d.x + 4, z: d.z });
    const msg = { t: "build", item, x: d.x, z: d.z, rot: 0 } as const;
    build.handle(p, msg);
    build.handle(p, msg);
    expect(build.machines.all.size).toBe(1);
    expect(p.inventory[item]).toBe(1);
    const m = [...build.machines.all.values()][0]!;
    const vein = seam(d.id);
    const ore = item === "excavator" ? vein.item : "coal";
    expect(m.ore).toBe(ore);
    expect(drillHint(world, item, d.id)).toContain(ITEMS[ore].name);
    runConsumer(m, 1, 10);
    expect(m.stored).toBe(MACHINES[item].rate * 10 * (item === "extractor" ? 1 : vein.purity));
    const sim = new MachineSim();
    sim.load(structuredClone(build.machines.save()));
    const restored = sim.all.get(m.id)!;
    expect(takeOne(restored, () => true)).toBe(ore);
    expect(restored.stored).toBe(m.stored - 1);
    build.handle(p, { t: "machine", id: m.id, op: "take", count: 2 });
    expect(p.inventory[ore]).toBe(2);
  }
});

test("fixed workshops accept their ingredients, stop on a full output and expose the actual recipe in the Codex", () => {
  for (const type of millTypes) {
    const sim = new MachineSim(),
      m = sim.add(type, 0, 0, 0, 0, null);
    const cycle = milling[type];
    expect(wantsPower(m)).toBeFalse();
    expect(accept(m, "logs")).toBeFalse();
    for (const [item, count] of cycle.uses) for (let i = 0; i < count; i++) expect(accept(m, item)).toBeTrue();
    if ("fluid" in cycle) m.water = cycle.fluid[1];
    expect(wantsPower(m)).toBeTrue();
    runConsumer(m, 0.5, cycle.seconds);
    const saved = structuredClone(sim.save());
    sim.load(saved);
    const r = sim.all.get(m.id)!;
    runConsumer(r, 0.5, cycle.seconds);
    const [id, n] = cycle.makes;
    expect(r.output[id]).toBe(n);
    expect(takeOne(r, () => true)).toBe(id);
    expect(wantsPower(r)).toBeFalse();
    r.input = Object.fromEntries(cycle.uses);
    r.water = 10;
    r.output[id] = MACHINES[type].capacity;
    expect(wantsPower(r)).toBeFalse();
    expect(codexOf(id).sources[0]?.machineItem).toBe(type);
  }
});

test("a real pipe supplies the concrete plant and precast foundations consume its output", () => {
  const sim = new MachineSim();
  const pump = sim.add("pump", 0, 0, 0, 0, null),
    plant = sim.add("concrete_plant", 12, 0, 0, 0, null);
  pump.water = 6;
  plant.input.aggregate = 3;
  expect(wantsPower(plant)).toBeFalse();
  dispatch([pump, plant], [{ a: pump.id, b: plant.id, id: 1, length: 12, cost: 6, flow: 0 }], "water", 2, (m, n) => {
    m.water += n;
  });
  expect(plant.water).toBe(6);
  runConsumer(plant, 1, 4);
  expect([plant.output.concrete, plant.water]).toEqual([2, 0]);
  expect(MILL_RECIPES.find((r) => r.id === "precast")).toMatchObject({
    output: "foundation",
    count: 8,
    inputs: { concrete: 4 },
  });
});
