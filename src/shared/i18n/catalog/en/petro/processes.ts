import { PACKED } from "../../../../petro/recipes";

const NAMES: Record<string, string> = {
  distill: "Fractional Distillation",
  distill_heavy: "Heavy Distillation",
  crack: "Thermal Cracking",
  crack_catalytic: "Catalytic Cracking",
  refine_fuel: "Refined Fuel",
  refine_turbo: "Turbofuel",
  plastic: "Industrial Plastic",
  rubber: "Synthetic Rubber",
  carbon_fiber: "Carbon Fiber",
  resin_synth: "Synthetic Resin",
  acid_basic: "Contact Acid",
  acid: "Acid with Oxygen",
  lubricant: "Lubricant",
  bearing: "Precision Bearing",
  catalyst: "Catalyst",
  electrolysis: "Electrolysis",
  treat: "Purification",
  treat_filtered: "Filtered Purification",
};
for (const fluid of Object.keys(PACKED)) {
  NAMES[`pack_${fluid}`] = "Package";
  NAMES[`unpack_${fluid}`] = "Unpackage";
}
/** The name of every plant recipe in English, by id. */
export const EN_PROCESSES: Record<string, { name: string }> = Object.fromEntries(
  Object.entries(NAMES).map(([id, name]) => [id, { name }]),
);
