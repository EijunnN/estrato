import type { ItemId } from "../items";

/** What a smelter can make: one entry per ore, so new metals are just more rows. Pure data. */
export interface SmeltRecipe {
  id: string;
  input: ItemId;
  /** Units of `input` used per cycle. */
  inCount: number;
  output: ItemId;
  /** Units of `output` made per cycle. */
  outCount: number;
  /** Seconds per cycle at full power. */
  seconds: number;
}

export const SMELTING: SmeltRecipe[] = [
  // 30 ingots/min: one smelter keeps up with one extractor (0.5 ore/s).
  { id: "ferrite_ingot", input: "ferrite_ore", inCount: 1, output: "ferrite_ingot", outCount: 1, seconds: 2 },
  { id: "copper_ingot", input: "copper_ore", inCount: 1, output: "copper_ingot", outCount: 1, seconds: 2 },
  // Titanium smelts slower: 20 ingots/min.
  { id: "titanium_ingot", input: "titanium_ore", inCount: 1, output: "titanium_ingot", outCount: 1, seconds: 3 },
  // Recycling: two lumps of slag (refinery by-product) give back one ferrite ingot.
  { id: "slag_ingot", input: "slag", inCount: 2, output: "ferrite_ingot", outCount: 1, seconds: 3 },
];

/** Recipe by id (safe for untrusted strings and saved data). */
export const smeltRecipe = (id: unknown): SmeltRecipe | undefined =>
  typeof id === "string" ? SMELTING.find((r) => r.id === id) : undefined;

/** The recipe that smelts this item, if any. */
export const smeltingFor = (item: ItemId): SmeltRecipe | undefined => SMELTING.find((r) => r.input === item);
