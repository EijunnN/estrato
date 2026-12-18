import { expect, test } from "bun:test";
import { ITEM_MESHES } from "../../../src/client/items/itemLibrary";
import { CABLE_PORTS, MACHINE_PARTS } from "../../../src/client/machines/machineLibrary";
import { blueprintTechs } from "../../../src/shared/blueprints/transform";
import { codexOf } from "../../../src/shared/codex/itemCodex";
import { machineRole } from "../../../src/shared/codex/machineRoles";
import { ITEMS } from "../../../src/shared/data/items";
import { MACHINES } from "../../../src/shared/data/machines";
import { assembleRecipe } from "../../../src/shared/data/production/assembling";
import { RECIPE_BY_ID } from "../../../src/shared/data/recipes";
import { TECH_BY_ID } from "../../../src/shared/data/tech";
import { fluidOf, fluidRole } from "../../../src/shared/refining/fluids";
import { fuelsFor } from "../../../src/shared/refining/machines";
import { boundsOf, readGlb } from "../../support/glb";

test("both plants are what G5 specifies: output, water, hold, links, ports and cost", () => {
  const spec = (t: "fusion" | "annihilator") => {
    const d = MACHINES[t];
    return [d.outputKW, d.height, d.radius, d.tank, d.rate, d.capacity, d.maxLinks, d.pipeLinks, d.ports.length];
  };
  expect(spec("fusion")).toEqual([12000, 7.6, 4.1, 100, 4, 80, 4, 2, 1]);
  expect(spec("annihilator")).toEqual([36000, 10, 4.1, 100, 8, 80, 4, 2, 1]);
  for (const t of ["fusion", "annihilator"] as const) {
    expect(MACHINES[t].ports[0]).toMatchObject({ kind: "in", x: 0, y: 0.9, z: -3.6 });
    expect(MACHINES[t].pipePort).toMatchObject({ x: 3.6, y: 1.2, z: 0 });
    expect(CABLE_PORTS[t]?.toArray()).toEqual([-2.32, 2.45, -1.67]);
    expect([fluidRole(t), fluidOf({ type: t, recipe: null })]).toEqual(["sink", "water"]);
    expect(machineRole(t)).toContain("MW");
    expect(RECIPE_BY_ID.get(t)?.tech).toBe("energy");
  }
  expect([fuelsFor("fusion"), fuelsFor("annihilator")]).toEqual([["fusion_cell"], ["antimatter"]]);
  expect(RECIPE_BY_ID.get("fusion")).toMatchObject({
    inputs: { heavy_frame: 12, superconductor: 16, quantum_core: 2 },
    seconds: 10,
  });
  expect(RECIPE_BY_ID.get("annihilator")).toMatchObject({
    inputs: { heavy_frame: 20, superconductor: 32, quantum_core: 6, stable_matter: 12 },
    seconds: 14,
  });
  expect(TECH_BY_ID.energy).toMatchObject({ requires: ["physics"], cost: {} });
});

test("fuel recipes, their codex entries and the blueprint techs they need", () => {
  expect(assembleRecipe("fusion_cell")).toMatchObject({ tech: "energy", seconds: 8, outCount: 1 });
  expect(assembleRecipe("antimatter")).toMatchObject({ tech: "energy", seconds: 24, outCount: 1 });
  for (const [fuel, plant] of [
    ["fusion_cell", "fusion"],
    ["antimatter", "annihilator"],
  ] as const) {
    const text = JSON.stringify(codexOf(fuel));
    expect(text).toContain(ITEMS[plant].name);
    expect(text).not.toContain(ITEMS.generator.name); // not a fuel for the old generators
    const machine = { type: "assembler" as const, x: 0, z: 0, rot: 0, recipe: fuel };
    expect(blueprintTechs({ machines: [machine], belts: [], pipes: [], cables: [] } as never, {})).toContain("energy");
  }
});

test("the models: both plants and both fuels are in the GLBs, at their size, with a LOD, under budget", async () => {
  const path = "assets/machines/machines.glb";
  expect(Bun.file(path).size).toBeLessThan(8_500_000);
  const g = await readGlb(path);
  const names = new Set(g.nodes.map((n) => n.name));
  for (const [type, top] of [
    ["fusion", 7.6],
    ["annihilator", 10],
  ] as const) {
    for (const part of MACHINE_PARTS[type]) expect([part, names.has(part)]).toEqual([part, true]);
    expect(names.has(`${type}_body_lod1`)).toBeTrue();
    const [min, max] = boundsOf(g, `${type}_body`);
    expect(min[1]).toBeCloseTo(0, 1);
    expect(Math.abs(max[1]! - top)).toBeLessThan(0.45);
    expect(Math.max(max[0]!, max[2]!, -min[0]!, -min[2]!)).toBeLessThan(4.3); // inside its 4.1 m footprint (+ mouths)
    const [lo, hi] = boundsOf(g, `${type}_rotor`);
    expect(Math.abs(lo[0]! + hi[0]!) + Math.abs(lo[2]! + hi[2]!)).toBeLessThan(0.05); // it spins about the plant's axis
  }
  const items = new Set((await readGlb("assets/items/items.glb")).nodes.map((n) => n.name));
  expect([ITEM_MESHES.fusion_cell, ITEM_MESHES.antimatter].map((n) => [n, items.has(n)])).toEqual([
    ["item_fusion_cell", true],
    ["item_antimatter", true],
  ]);
});
