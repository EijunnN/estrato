import type { ItemId } from "./items";

/** Fabrication recipes, grouped into the wrist computer's categories. Pure data. */

export type RecipeCategory = "extraction" | "power" | "logistics" | "building";

export interface CategoryDef {
  id: RecipeCategory;
  name: string;
  /** Shown instead of recipes while a category has none yet. */
  locked?: string;
}

export const CATEGORIES: CategoryDef[] = [
  { id: "extraction", name: "Extracción" },
  { id: "power", name: "Energía" },
  { id: "logistics", name: "Logística", locked: "Cintas y almacenes: próximamente" },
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
];

export const RECIPE_BY_ID = new Map(RECIPES.map((r) => [r.id, r]));

/** Max jobs waiting in one player's fabrication queue. */
export const QUEUE_MAX = 8;
