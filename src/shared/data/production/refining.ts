import { EN_REFINING } from "../../i18n/catalog/en/world/recipes/refining";
import { localize } from "../../i18n/localize";
import type { FluidKind } from "../../refining/fluids";
import type { ItemId } from "../items";
import type { TechId } from "../tech";

/**
 * What a refinery can make: one solid ingredient (two in some alternative recipes; by belt or by hand) and litres of
 * one fluid (by pipe) into a product, and for some a by-product that leaves by the same mouth. Washing ore in water
 * gives half again as many ingredients as smelting; gas turns coal into polymer and uranium into fuel rods; spent
 * fuel is reprocessed into new rods and slag. The player picks the recipe. Pure data.
 */
export interface RefineRecipe {
  id: string;
  name: string;
  input: ItemId;
  /** Units of `input` used per cycle. */
  inCount: number;
  /** A second solid ingredient and its units per cycle. */
  input2?: [ItemId, number];
  fluid: FluidKind;
  /** Litres of `fluid` used per cycle. */
  litres: number;
  output: ItemId;
  outCount: number;
  /** A by-product and its units per cycle: it has its own room in the output (rules/production.ts). */
  extra?: [ItemId, number];
  /** Seconds per cycle at full power. */
  seconds: number;
  /** The research that allows it (none: available with the refinery). */
  tech?: TechId;
  /** An alternative recipe: locked until a capsule's black box gives it (capsules/alts.ts). */
  alt?: boolean;
}

type Pair<T> = [T, number];
const row = (
  id: string,
  name: string,
  [input, inCount]: Pair<ItemId>,
  [fluid, litres]: Pair<FluidKind>,
  [output, outCount]: Pair<ItemId>,
  seconds: number,
  more: Pick<RefineRecipe, "tech" | "alt" | "extra" | "input2"> = {},
): RefineRecipe => ({ id, name, input, inCount, fluid, litres, output, outCount, seconds, ...more });

export const REFINING: RefineRecipe[] = [
  row("ferrite_wash", "Lavado de Ferrita", ["ferrite_ore", 2], ["water", 2], ["ferrite_ingot", 3], 4),
  row("copper_wash", "Lavado de Cobre", ["copper_ore", 2], ["water", 2], ["copper_ingot", 3], 4),
  row("titanium_wash", "Lavado de Titanio", ["titanium_ore", 2], ["water", 3], ["titanium_ingot", 3], 5),
  row("polymer", "Polímero industrial", ["coal", 2], ["gas", 3], ["polymer", 2], 4),
  row("fuel_rod", "Barra nuclear", ["uranium_ore", 3], ["gas", 4], ["fuel_rod", 1], 8, { tech: "nuclear" }),
  // The closed nuclear cycle: four spent rods make a new one, and slag.
  row("waste_reprocess", "Reprocesado de residuos", ["nuclear_waste", 4], ["water", 6], ["fuel_rod", 1], 12, {
    ...{ tech: "nuclear", extra: ["slag", 2] },
  }),
  // Alternative recipes (capsules/alts.ts).
  row("steel_refined", "Acero por Refinería", ["ferrite_ore", 3], ["water", 3], ["steel_beam", 3], 6, {
    ...{ alt: true, input2: ["coal", 2], extra: ["slag", 1] },
  }),
  row("polymer_catalyzed", "Polímero Catalizado", ["coal", 2], ["gas", 2], ["polymer", 4], 4, { alt: true }),
  row("titanium_flux", "Titanio con Fundente", ["titanium_ore", 2], ["gas", 2], ["titanium_ingot", 4], 5, {
    ...{ alt: true, extra: ["slag", 1] },
  }),
  row("plutonium_rod", "Barra Nuclear Reciclada", ["nuclear_waste", 3], ["gas", 5], ["plutonium_rod", 1], 10, {
    ...{ alt: true, tech: "nuclear", extra: ["slag", 1] },
  }),
];

localize("recipes.refining", Object.fromEntries(REFINING.map((r) => [r.id, r])), { en: EN_REFINING }, ["name"]);

/** Recipe by id (safe for untrusted strings and saved data). */
export const refineRecipe = (id: unknown): RefineRecipe | undefined =>
  typeof id === "string" ? REFINING.find((r) => r.id === id) : undefined;

/** The solid ingredients of a recipe, in order. */
export const refineInputs = (r: RefineRecipe): Pair<ItemId>[] => [
  [r.input, r.inCount],
  ...(r.input2 ? [r.input2] : []),
];
