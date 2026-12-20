import { EN_ASSEMBLING } from "../../i18n/catalog/en/world/recipes/assembling";
import { localize } from "../../i18n/localize";
import { PETRO_ASSEMBLING } from "../../petro/catalog/assembly";
import type { ItemId } from "../items";

/** What an assembler can make: two ingredients into one part. The player picks the recipe. Pure data. */

export interface Ingredient {
  item: ItemId;
  /** Units used per cycle. */
  count: number;
}

export interface AssembleRecipe {
  id: string;
  /** Always two, in the order the machine's pages and display list them (A, B). */
  inputs: readonly [Ingredient, Ingredient];
  output: ItemId;
  /** Units of `output` made per cycle. */
  outCount: number;
  /** Seconds per cycle at full power. */
  seconds: number;
  /** Its own name (alternative recipes; the others go by what they make). */
  name?: string;
  /** An alternative recipe: locked until a capsule's black box gives it (capsules/alts.ts). */
  alt?: boolean;
  tech?: import("../tech").TechId;
}

export const ASSEMBLING: AssembleRecipe[] = [
  {
    id: "steel_beam",
    inputs: [
      { item: "ferrite_ingot", count: 2 },
      { item: "coal", count: 1 },
    ],
    output: "steel_beam",
    outCount: 1,
    seconds: 4,
  },
  {
    id: "circuit",
    inputs: [
      { item: "ferrite_ingot", count: 1 },
      { item: "copper_ingot", count: 2 },
    ],
    output: "circuit",
    outCount: 1,
    seconds: 4,
  },
  {
    // Titanium's first automated chain: the cell that solar panels, batteries and jetpacks are built from.
    id: "power_cell",
    inputs: [
      { item: "titanium_ingot", count: 1 },
      { item: "circuit", count: 2 },
    ],
    output: "power_cell",
    outCount: 1,
    seconds: 5,
  },
  {
    ...{ id: "circuit_titanium", name: "Circuito de Titanio", alt: true, output: "circuit", outCount: 2, seconds: 4 },
    inputs: [
      { item: "titanium_ingot", count: 1 },
      { item: "copper_ingot", count: 2 },
    ],
  },
  {
    ...{ id: "power_cell_compact", name: "Celda Compacta", alt: true, output: "power_cell", outCount: 1, seconds: 4 },
    inputs: [
      { item: "polymer", count: 2 },
      { item: "circuit", count: 1 },
    ],
  },
  {
    id: "fusion_cell",
    tech: "energy",
    inputs: [
      { item: "helium3", count: 4 },
      { item: "coolant", count: 2 },
    ],
    output: "fusion_cell",
    outCount: 1,
    seconds: 8,
  },
  {
    id: "antimatter",
    tech: "energy",
    inputs: [
      { item: "stable_matter", count: 4 },
      { item: "quantum_core", count: 1 },
    ],
    output: "antimatter",
    outCount: 1,
    seconds: 24,
  },
  {
    id: "superconductor",
    tech: "physics",
    inputs: [
      { item: "iridium", count: 2 },
      { item: "copper_ingot", count: 3 },
    ],
    output: "superconductor",
    outCount: 2,
    seconds: 5,
  },
  ...PETRO_ASSEMBLING,
];

localize("recipes.assembling", Object.fromEntries(ASSEMBLING.map((r) => [r.id, r])), { en: EN_ASSEMBLING }, ["name"]);

/** Recipe by id (safe for untrusted strings and saved data). */
export const assembleRecipe = (id: unknown): AssembleRecipe | undefined =>
  typeof id === "string" ? ASSEMBLING.find((r) => r.id === id) : undefined;
