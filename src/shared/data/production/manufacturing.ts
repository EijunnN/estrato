import type { ItemId } from "../items";
import type { TechId } from "../tech";
import type { Ingredient } from "./assembling";

/**
 * What a manufacturer can make: three ingredients (one per belt mouth, or loaded by hand) into one tier 3 / 4 part.
 * None of these parts has a hand recipe: only a manufacturer makes them. The player picks the recipe. Pure data.
 */
export interface ManufactureRecipe {
  id: string;
  name: string;
  inputs: readonly [Ingredient, Ingredient, Ingredient];
  output: ItemId;
  outCount: number;
  /** Seconds per cycle at full power. */
  seconds: number;
  /** The research that allows it (none: available with the manufacturer). */
  tech?: TechId;
}

type Row = [ItemId, number];
const row = (output: ItemId, name: string, ins: [Row, Row, Row], seconds: number, tech?: TechId) =>
  ({
    ...{ id: output, name, output, outCount: 1, seconds, ...(tech ? { tech } : {}) },
    inputs: ins.map(([item, count]) => ({ item, count })) as unknown as ManufactureRecipe["inputs"],
  }) satisfies ManufactureRecipe;

export const MANUFACTURING: ManufactureRecipe[] = [
  row(
    "heavy_frame",
    "Bastidor pesado",
    [
      ["steel_beam", 3],
      ["titanium_ingot", 2],
      ["polymer", 2],
    ],
    6,
  ),
  row(
    "quantum_cpu",
    "Procesador cuántico",
    [
      ["circuit", 2],
      ["power_cell", 1],
      ["polymer", 2],
    ],
    8,
  ),
  row(
    "orbital_module",
    "Módulo orbital",
    [
      ["heavy_frame", 2],
      ["steel_beam", 4],
      ["circuit", 2],
    ],
    12,
  ),
  row(
    "propulsion_core",
    "Núcleo de propulsión",
    [
      ["quantum_cpu", 2],
      ["heavy_frame", 2],
      ["fuel_rod", 1],
    ],
    16,
    "nuclear",
  ),
];

/** Recipe by id (safe for untrusted strings and saved data). */
export const manufactureRecipe = (id: unknown): ManufactureRecipe | undefined =>
  typeof id === "string" ? MANUFACTURING.find((r) => r.id === id) : undefined;
