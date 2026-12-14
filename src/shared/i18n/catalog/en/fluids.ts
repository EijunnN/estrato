import type { FluidKind } from "../../../refining/fluids";

/** The two pipe fluids in English: their name and the capitalized label on a gauge. */
export const EN_FLUIDS: Record<FluidKind, { name: string; upper: string }> = {
  water: { name: "Water", upper: "WATER" },
  gas: { name: "Stratic Gas", upper: "GAS" },
};
