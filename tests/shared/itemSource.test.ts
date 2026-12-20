import { expect, test } from "bun:test";
import { PHASES } from "../../src/shared/campaign/phases";
import type { ItemId } from "../../src/shared/data/items";
import { itemSource, producerName, producersOf, productsOf } from "../../src/shared/data/production/itemSource";

test("every material of every phase cargo says where it is made", () => {
  const items = PHASES.flatMap((p) => Object.keys(p.cargo) as ItemId[]);
  expect(items.filter((id) => !itemSource(id))).toEqual([]);
});

test("item sources name the machine (and a refinery's ingredients)", () => {
  const want: Partial<Record<ItemId, string>> = {
    ferrite_ingot: "Fundidora",
    copper_ingot: "Fundidora",
    titanium_ingot: "Fundidora",
    steel_beam: "Ensamblador",
    circuit: "Ensamblador",
    power_cell: "Ensamblador",
    polymer: "Refinería · Carbón + Gas",
    fuel_rod: "Refinería · Uranio + Gas",
    heavy_frame: "Manufacturador",
    quantum_cpu: "Manufacturador",
    orbital_module: "Manufacturador",
    propulsion_core: "Manufacturador",
  };
  for (const [id, source] of Object.entries(want) as [ItemId, string][])
    expect([id, itemSource(id)]).toEqual([id, source]);
  expect(itemSource("logs")).toBeNull();
  expect(producerName("polymer")).toBe("Refinería");
});

test("producers and products are two views of the same recipes", () => {
  expect(producersOf("polymer")).toEqual(["refinery", "polymer_plant"]);
  expect(producersOf("ferrite_ingot")).toEqual(["smelter", "refinery"]); // smelted, or washed in water
  expect(productsOf("manufacturer")).toEqual(["heavy_frame", "quantum_cpu", "orbital_module", "propulsion_core"]);
  expect(productsOf("storage")).toEqual([]);
});
