import type { ItemId } from "./items";

/** Fabrication recipes, grouped into the wrist computer's categories. Pure data. */

export type RecipeCategory = "extraction" | "power" | "logistics" | "gear" | "building";

export interface CategoryDef {
  id: RecipeCategory;
  name: string;
  /** Shown instead of recipes while a category has none yet. */
  locked?: string;
}

export const CATEGORIES: CategoryDef[] = [
  { id: "extraction", name: "Extracción" },
  { id: "power", name: "Energía" },
  { id: "logistics", name: "Logística" },
  { id: "gear", name: "Equipo" },
  { id: "building", name: "Construcción", locked: "Cimientos y muros: próximamente" },
];

export type Cost = Partial<Record<ItemId, number>>;

export interface Recipe {
  id: string;
  category: RecipeCategory;
  output: ItemId;
  count: number;
  inputs: Cost;
  /** Fabrication time per unit (s). */
  seconds: number;
}

export const RECIPES: Recipe[] = [
  {
    id: "extractor",
    category: "extraction",
    output: "extractor",
    count: 1,
    inputs: { ferrite_ore: 30, branches: 9 },
    seconds: 6,
  },
  {
    // Raw ore, like the first extractor, so smelting never blocks the start.
    id: "smelter",
    category: "extraction",
    output: "smelter",
    count: 1,
    inputs: { ferrite_ore: 25, branches: 10 },
    seconds: 5,
  },
  {
    id: "assembler",
    category: "extraction",
    output: "assembler",
    count: 1,
    inputs: { ferrite_ingot: 20, copper_ingot: 12, cable: 6 },
    seconds: 6,
  },
  {
    id: "generator",
    category: "power",
    output: "generator",
    count: 1,
    inputs: { ferrite_ore: 20, branches: 15 },
    seconds: 5,
  },
  {
    id: "cable",
    category: "power",
    output: "cable",
    count: 2,
    inputs: { ferrite_ore: 3 },
    seconds: 2,
  },
  {
    id: "pole",
    category: "power",
    output: "pole",
    count: 1,
    inputs: { ferrite_ore: 6, cable: 1 },
    seconds: 3,
  },
  {
    id: "pump",
    category: "power",
    output: "pump",
    count: 1,
    inputs: { steel_beam: 4, copper_ingot: 10, circuit: 2 },
    seconds: 5,
  },
  {
    id: "turbine",
    category: "power",
    output: "turbine",
    count: 1,
    inputs: { steel_beam: 10, circuit: 6, copper_ingot: 15 },
    seconds: 8,
  },
  {
    id: "storage",
    category: "logistics",
    output: "storage",
    count: 1,
    inputs: { ferrite_ingot: 20, logs: 4 },
    seconds: 5,
  },
  {
    id: "belt",
    category: "logistics",
    output: "belt",
    count: 2,
    inputs: { ferrite_ingot: 2 },
    seconds: 2,
  },
  {
    id: "splitter",
    category: "logistics",
    output: "splitter",
    count: 1,
    inputs: { ferrite_ingot: 6, belt: 2 },
    seconds: 3,
  },
  {
    id: "merger",
    category: "logistics",
    output: "merger",
    count: 1,
    inputs: { ferrite_ingot: 6, belt: 2 },
    seconds: 3,
  },
  {
    id: "pipe",
    category: "logistics",
    output: "pipe",
    count: 2,
    inputs: { ferrite_ingot: 2, copper_ingot: 1 },
    seconds: 2,
  },
  {
    id: "respirator",
    category: "gear",
    output: "respirator",
    count: 1,
    inputs: { circuit: 4, steel_beam: 2, coal: 10 },
    seconds: 6,
  },
];

export const RECIPE_BY_ID = new Map(RECIPES.map((r) => [r.id, r]));

/** Max jobs waiting in one player's fabrication queue. */
export const QUEUE_MAX = 8;
