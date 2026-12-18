import { GRAVITY_RECIPES } from "../gravity/catalog";
import { HYDRAULIC_RECIPES } from "../hydraulics/catalog";
import { EN_CATEGORIES } from "../i18n/catalog/en/world/recipes/categories";
import { localize } from "../i18n/localize";
import { LOGIC_RECIPES } from "../logic/catalog";
import { MANUFACTURING_RECIPES } from "../manufacturing/catalog";
import { SCIENCE_RECIPES } from "../physics/catalog";
import { ENERGY_RECIPES } from "../physics/energy";
import { REFINING_RECIPES } from "../refining/catalog";
import { ROBOT_RECIPES } from "../robots/catalog";
import { STORE_RECIPES } from "../storage/catalog";
import { TRAIN_RECIPES } from "../trains/catalog";
import { UTILITY_RECIPES } from "../utility/catalog";
import { DRONE_RECIPES } from "./catalog/drones";
import { POWER_RECIPES } from "./catalog/power";
import { STRUCTURE_RECIPES } from "./catalog/structures";
import type { ItemId } from "./items";
import type { TechId } from "./tech";
/** Fabrication recipes, grouped into the wrist computer's categories. Pure data. */
export type RecipeCategory = "extraction" | "power" | "logistics" | "gear" | "building";
export interface CategoryDef {
  id: RecipeCategory;
  name: string;
  /** What is still to come in the category (shown under its blueprints). */
  soon?: string;
}

export const CATEGORIES: CategoryDef[] = [
  { id: "extraction", name: "Extracción" },
  { id: "power", name: "Energía" },
  { id: "logistics", name: "Logística" },
  { id: "gear", name: "Equipo" },
  { id: "building", name: "Construcción" },
];
localize("categories", Object.fromEntries(CATEGORIES.map((c) => [c.id, c])), { en: EN_CATEGORIES }, ["name"]);

export type Cost = Partial<Record<ItemId, number>>;

export interface Recipe {
  id: string;
  category: RecipeCategory;
  output: ItemId;
  count: number;
  inputs: Cost;
  /** Fabrication time per unit (s). */
  seconds: number;
  /** The research that unlocks it (none: known from the start). */
  tech?: TechId;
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
    tech: "assembly",
    category: "extraction",
    output: "assembler",
    count: 1,
    inputs: { ferrite_ingot: 20, copper_ingot: 12, cable: 6 },
    seconds: 6,
  },
  {
    id: "rover",
    category: "logistics",
    output: "rover",
    tech: "assembly",
    count: 1,
    inputs: { steel_beam: 16, circuit: 8, ferrite_ingot: 24 },
    seconds: 8,
  },
  {
    id: "generator",
    category: "power",
    output: "generator",
    count: 1,
    inputs: { ferrite_ore: 20, branches: 15 },
    seconds: 5,
  },
  { id: "cable", category: "power", output: "cable", count: 2, inputs: { ferrite_ore: 3 }, seconds: 2 },
  { id: "pole", category: "power", output: "pole", count: 1, inputs: { ferrite_ore: 6, cable: 1 }, seconds: 3 },
  {
    id: "pump",
    tech: "steam",
    category: "power",
    output: "pump",
    count: 1,
    inputs: { steel_beam: 4, copper_ingot: 10, circuit: 2 },
    seconds: 5,
  },
  {
    id: "turbine",
    tech: "steam",
    category: "power",
    output: "turbine",
    count: 1,
    inputs: { steel_beam: 10, circuit: 6, copper_ingot: 15 },
    seconds: 8,
  },
  {
    id: "storage",
    tech: "logistics",
    category: "logistics",
    output: "storage",
    count: 1,
    inputs: { ferrite_ingot: 20, logs: 4 },
    seconds: 5,
  },
  {
    id: "belt",
    tech: "logistics",
    category: "logistics",
    output: "belt",
    count: 2,
    inputs: { ferrite_ingot: 2 },
    seconds: 2,
  },
  {
    id: "splitter",
    tech: "distribution",
    category: "logistics",
    output: "splitter",
    count: 1,
    inputs: { ferrite_ingot: 6, belt: 2 },
    seconds: 3,
  },
  {
    id: "merger",
    tech: "distribution",
    category: "logistics",
    output: "merger",
    count: 1,
    inputs: { ferrite_ingot: 6, belt: 2 },
    seconds: 3,
  },
  // Advanced logistics: titanium belts, the filtering splitter and the lift.
  ...(
    [
      ["belt2", 2, { titanium_ingot: 1, steel_beam: 1 }, 2],
      ["smart_splitter", 1, { ferrite_ingot: 8, circuit: 4, titanium_ingot: 4 }, 4],
      ["lift", 1, { steel_beam: 6, belt: 4, titanium_ingot: 2 }, 4],
    ] as const
  ).map(([id, count, inputs, seconds]) => ({
    ...{ id, tech: "advanced_logistics" as const, category: "logistics" as const },
    ...{ output: id, count, inputs, seconds },
  })),
  {
    ...{ id: "pipe", tech: "steam", category: "logistics", output: "pipe", count: 2, seconds: 2 },
    inputs: { ferrite_ingot: 2, copper_ingot: 1 },
  },
  ...HYDRAULIC_RECIPES,
  ...POWER_RECIPES,
  ...DRONE_RECIPES,
  ...TRAIN_RECIPES,
  ...REFINING_RECIPES,
  ...MANUFACTURING_RECIPES,
  {
    ...{ id: "respirator", tech: "hazmat", category: "gear", output: "respirator", count: 1, seconds: 6 },
    inputs: { circuit: 4, steel_beam: 2, coal: 10 },
  },
  {
    // The research nexus: cheap raw materials, so research can start on the first day.
    id: "nexus",
    category: "building",
    output: "nexus",
    count: 1,
    inputs: { ferrite_ore: 15, branches: 6 },
    seconds: 4,
  },
  ...STORE_RECIPES,
  ...STRUCTURE_RECIPES, // building pieces (catalog/structures.ts)
  ...UTILITY_RECIPES, // floodlight and radar tower (shared/utility/catalog.ts)
  ...LOGIC_RECIPES, // sensor, power switch and LED sign (shared/logic/catalog.ts)
  ...SCIENCE_RECIPES,
  ...ENERGY_RECIPES,
  ...GRAVITY_RECIPES,
  ...ROBOT_RECIPES, // roboport and construction bots (shared/robots/catalog.ts)
];

export const RECIPE_BY_ID = new Map(RECIPES.map((r) => [r.id, r]));

/** Max jobs waiting in one player's fabrication queue. */
export const QUEUE_MAX = 8;
