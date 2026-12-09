import type { FluidKind } from "../../refining/fluids";
import type { ItemId } from "../items";
import type { TechId } from "../tech";

/**
 * What a refinery can make: one solid ingredient (by belt or by hand) and litres of one fluid (by pipe) into a product.
 * Washing ore in water gives half again as many ingredients as smelting; gas turns coal into polymer and uranium into
 * fuel rods. The player picks the recipe. Pure data.
 */
export interface RefineRecipe {
  id: string;
  name: string;
  input: ItemId;
  /** Units of `input` used per cycle. */
  inCount: number;
  fluid: FluidKind;
  /** Litres of `fluid` used per cycle. */
  litres: number;
  output: ItemId;
  outCount: number;
  /** Seconds per cycle at full power. */
  seconds: number;
  /** The research that allows it (none: available with the refinery). */
  tech?: TechId;
}

const row = (
  id: string,
  name: string,
  [input, inCount]: [ItemId, number],
  [fluid, litres]: [FluidKind, number],
  [output, outCount]: [ItemId, number],
  seconds: number,
  tech?: TechId,
): RefineRecipe => ({ id, name, input, inCount, fluid, litres, output, outCount, seconds, ...(tech ? { tech } : {}) });

export const REFINING: RefineRecipe[] = [
  row("ferrite_wash", "Lavado de Ferrita", ["ferrite_ore", 2], ["water", 2], ["ferrite_ingot", 3], 4),
  row("copper_wash", "Lavado de Cobre", ["copper_ore", 2], ["water", 2], ["copper_ingot", 3], 4),
  row("titanium_wash", "Lavado de Titanio", ["titanium_ore", 2], ["water", 3], ["titanium_ingot", 3], 5),
  row("polymer", "Polímero industrial", ["coal", 2], ["gas", 3], ["polymer", 2], 4),
  row("fuel_rod", "Barra nuclear", ["uranium_ore", 3], ["gas", 4], ["fuel_rod", 1], 8, "nuclear"),
];

/** Recipe by id (safe for untrusted strings and saved data). */
export const refineRecipe = (id: unknown): RefineRecipe | undefined =>
  typeof id === "string" ? REFINING.find((r) => r.id === id) : undefined;
