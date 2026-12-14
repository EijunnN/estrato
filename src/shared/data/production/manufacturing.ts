import { EN_MANUFACTURING } from "../../i18n/catalog/en/world/recipes/manufacturing";
import { localize } from "../../i18n/localize";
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
  /** An alternative recipe: locked until a capsule's black box gives it (capsules/alts.ts). */
  alt?: boolean;
}

type Row = [ItemId, number];
type More = Partial<Pick<ManufactureRecipe, "id" | "outCount" | "alt">>;
const row = (output: ItemId, name: string, ins: [Row, Row, Row], seconds: number, tech?: TechId, more: More = {}) =>
  ({
    ...{ id: output, name, output, outCount: 1, seconds, ...(tech ? { tech } : {}), ...more },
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
  // Alternative recipes (capsules/alts.ts): a frame with no titanium, and two processors from one cell.
  row(
    "heavy_frame",
    "Bastidor Fundido",
    [
      ["steel_beam", 4],
      ["ferrite_ingot", 6],
      ["polymer", 1],
    ],
    5,
    undefined,
    { id: "heavy_frame_cast", alt: true },
  ),
  row(
    "quantum_cpu",
    "Procesador Cuántico Optimizado",
    [
      ["circuit", 3],
      ["power_cell", 1],
      ["titanium_ingot", 1],
    ],
    8,
    undefined,
    { id: "quantum_cpu_optimized", alt: true, outCount: 2 },
  ),
];

localize("recipes.manufacturing", Object.fromEntries(MANUFACTURING.map((r) => [r.id, r])), { en: EN_MANUFACTURING }, [
  "name",
]);

/** Recipe by id (safe for untrusted strings and saved data). */
export const manufactureRecipe = (id: unknown): ManufactureRecipe | undefined =>
  typeof id === "string" ? MANUFACTURING.find((r) => r.id === id) : undefined;
