import type { FluidKind } from "../../../fluids/kinds";

/** The pipe fluids in English: their name, the capitalized label on a gauge and what they are for. */
export const EN_FLUIDS: Record<FluidKind, { name: string; upper: string; description: string }> = {
  water: { name: "Water", upper: "WATER", description: "Pumped from lakes and seas. Cools, washes ore and splits." },
  gas: {
    name: "Stratic Gas",
    upper: "GAS",
    description: "Stratic gas from toxic zones and light gas from distillation: one circuit carries both.",
  },
  crude: { name: "Crude Oil", upper: "CRUDE", description: "Comes out of oil fields. It does not burn: distil it." },
  naphtha: { name: "Naphtha", upper: "NAPHTHA", description: "Light fraction: the base of plastic and refined fuel." },
  heavy_oil: {
    name: "Heavy Fuel Oil",
    upper: "FUEL OIL",
    description: "Dense fraction: burn it, crack it or turn it into lubricant.",
  },
  fuel: { name: "Refined Fuel", upper: "FUEL", description: "Runs generators, combined cycles and the Rover." },
  turbofuel: { name: "Turbofuel", upper: "TURBO", description: "High-performance hydrogenated fuel." },
  lubricant: { name: "Industrial Lubricant", upper: "LUBRICANT", description: "For bearings and precision machinery." },
  acid: { name: "Sulfuric Acid", upper: "ACID", description: "Reagent for catalysts and chemical treatments." },
  hydrogen: { name: "Hydrogen", upper: "HYDROGEN", description: "From water electrolysis. Hydrogenates fuels." },
  oxygen: { name: "Oxygen", upper: "OXYGEN", description: "From water electrolysis. Oxidizes sulfur into acid." },
  wastewater: {
    name: "Wastewater",
    upper: "WASTE",
    description: "A by-product of cracking and chemistry: it has to be treated.",
  },
};
