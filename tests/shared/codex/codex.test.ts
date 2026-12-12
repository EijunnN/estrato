import { expect, test } from "bun:test";
import { matches } from "../../../src/client/holo/codex/search";
import { codexOf } from "../../../src/shared/codex/itemCodex";
import { machineRole } from "../../../src/shared/codex/machineRoles";
import { ITEMS, type ItemId } from "../../../src/shared/data/items";
import { MACHINES } from "../../../src/shared/data/machines";
import { RECIPES } from "../../../src/shared/data/recipes";

test("every field entry has a route, a description and at least one use", () => {
  for (const id of Object.keys(ITEMS) as ItemId[]) {
    const entry = codexOf(id);
    expect(entry.summary.trim()).not.toBe("");
    expect(entry.chain).toContain(ITEMS[id].name);
    expect(entry.sources.length).toBeGreaterThan(0);
    expect(entry.uses.length).toBeGreaterThan(0);
    for (const s of entry.sources) if (s.kind !== "world") expect(s.rate).toBeGreaterThan(0);
  }
  for (const m of Object.values(MACHINES)) {
    expect(machineRole(m.type).length).toBeGreaterThan(0);
    expect(machineRole(m.type).length).toBeLessThanOrEqual(58);
  }
  expect(codexOf("nexus").summary).toMatch(/Investiga.*cargamentos/);
});
test("industrial chains include the fluid supply and alternative recipes", () => {
  const p = codexOf("polymer");
  expect(p.chain).toMatch(/Colector de gas.*Carbón.*Refinería/);
  expect(p.sources[0]).toMatchObject({
    machineItem: "refinery",
    techId: "refining",
    rate: 30,
    count: 2,
    fluid: { litres: 3, name: "Gas" },
    ingredients: [{ item: "coal", count: 2 }],
  });
  expect(codexOf("circuit").chain).toMatch(/Fundidora.*Ensamblador/);
  expect(codexOf("fuel_rod").chain).toMatch(/Gas.*Uranio.*Refinería/);
  expect(codexOf("ferrite_ingot").sources.map((s) => s.machineItem)).toEqual(["smelter", "smelter", "refinery"]);
  expect(codexOf("pump").uses.some((u) => u.item === "copper_ingot")).toBe(true);
  expect(codexOf("polymer").uses.map((u) => u.kind)).toEqual(
    expect.arrayContaining(["phase", "tech", "product", "craft"]),
  );
});
test("manual plans are indexed both ways", () => {
  for (const r of RECIPES) {
    expect(codexOf(r.output).sources.some((s) => s.recipe === r.id)).toBe(true);
    for (const input of Object.keys(r.inputs) as ItemId[])
      expect(codexOf(input).uses.some((u) => u.recipe === r.id)).toBe(true);
  }
});
test("search ignores accents and indexes products and energy", () => {
  expect(matches(" POLIMERO ")[0]).toBe("polymer");
  expect(matches("polímero")).toContain("refinery");
  expect(matches("energia")).toContain("generator");
  expect(matches("nexo")[0]).toBe("nexus");
  expect(matches("gas")).toContain("gas_collector");
});
