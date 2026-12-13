import type { ItemId } from "../data/items";
import type { Cycle } from "../rules/production";

/** What the Forja de campos assembles, in the order its page lists them (the recipe id is what it makes). */
export interface ForgeRecipe extends Cycle {
  id: ItemId;
}
const make = (id: ItemId, seconds: number, ...uses: Array<[ItemId, number]>): ForgeRecipe => ({
  id,
  uses,
  makes: [id, 1],
  seconds,
});
export const FORGING: ForgeRecipe[] = [
  make("grav_coil", 8, ["graviton", 1], ["superconductor", 4], ["iridium", 2]),
  make("field_stabilizer", 10, ["graviton", 2], ["coolant", 2], ["quantum_cpu", 1]),
  make("antigrav_core", 16, ["grav_coil", 2], ["field_stabilizer", 1], ["quantum_core", 1]),
  make("warp_engine", 30, ["antigrav_core", 2], ["antimatter", 2], ["helium3", 4]),
];
export const forgeRecipe = (id: unknown) => FORGING.find((r) => r.id === id);
/** The synthesizer's only cycle: two of each for one crystal, ten seconds at 6 MW. */
export const SYNTHESIS: Cycle = {
  uses: [
    ["stable_matter", 2],
    ["superconductor", 2],
  ],
  makes: ["graviton", 1],
  seconds: 10,
};
