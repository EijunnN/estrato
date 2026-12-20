import type { Cost, Recipe } from "../data/recipes";
import type { TechId } from "../data/tech";
import type { MILLS } from "./catalog";

const kit = (id: keyof typeof MILLS, tech: TechId, inputs: Cost): Recipe => ({
  id,
  output: id,
  tech,
  category: "extraction",
  count: 1,
  seconds: 8,
  inputs,
});
export const MILL_RECIPES: Recipe[] = [
  kit("excavator", "assembly", { steel_beam: 10, circuit: 4, ferrite_ingot: 16 }),
  kit("crusher", "assembly", { steel_beam: 8, circuit: 3 }),
  kit("rolling_mill", "assembly", { steel_beam: 10, circuit: 4 }),
  kit("wire_mill", "assembly", { steel_beam: 6, copper_ingot: 12, circuit: 3 }),
  kit("concrete_plant", "steam", { metal_sheet: 8, steel_beam: 10, circuit: 4 }),
  kit("extractor2", "steam", { concrete: 10, metal_sheet: 12, copper_wire: 16, circuit: 6 }),
  kit("foundry", "refining", { concrete: 16, metal_sheet: 12, steel_beam: 20 }),
  kit("mixer", "refining", { metal_sheet: 10, copper_wire: 15, concrete: 8 }),
  kit("press", "refining", { concrete: 12, alloy: 8, metal_sheet: 12 }),
  kit("chip_fab", "refining", { casing: 6, circuit: 12, copper_wire: 24 }),
  kit("extractor3", "manufacturing", { casing: 12, advanced_circuit: 8, concrete: 20, alloy: 16 }),
  {
    id: "precast",
    tech: "architecture",
    category: "building",
    output: "foundation",
    count: 8,
    seconds: 4,
    inputs: { concrete: 4, metal_sheet: 2 },
  },
  {
    id: "industrial_rail",
    tech: "trains",
    category: "logistics",
    output: "rail",
    count: 32,
    seconds: 6,
    inputs: { casing: 4, alloy: 4 },
  },
  {
    id: "industrial_drones",
    tech: "drones",
    category: "logistics",
    output: "drone",
    count: 3,
    seconds: 12,
    inputs: { advanced_circuit: 3, casing: 3, power_cell: 3, copper_wire: 12 },
  },
];
