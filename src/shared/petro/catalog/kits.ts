import type { ItemId } from "../../data/items";
import type { Cost, Recipe, RecipeCategory } from "../../data/recipes";
import type { PetroTech } from "./techs";

/** [what it makes, category and research, materials, units per craft (1), its own id when it is a second way]. */
type Row = [output: ItemId, cat: RecipeCategory, tech: PetroTech, inputs: Cost, count?: number, id?: string];
const E = "petro";
const P = "power";
const L = "fluids";
const OLD = "logistics";
const ROWS: Row[] = [
  ["oil_pump", E, "oil_survey", { steel_beam: 16, metal_sheet: 12, circuit: 8, pipe: 8 }],
  ["fluid_container", L, "oil_survey", { metal_sheet: 2 }, 4],
  ["tank2", L, "hydrocarbons", { metal_sheet: 24, steel_beam: 12, pipe: 8 }],
  ["flow_meter", L, "hydrocarbons", { metal_sheet: 2, circuit: 2, pipe: 2 }],
  ["pipe_rack", L, "hydrocarbons", { steel_beam: 2, pipe: 3 }, 2],
  ["booster", L, "hydraulics", { casing: 4, copper_wire: 20, pipe: 6, circuit: 4 }],
  ["check_valve", L, "hydraulics", { metal_sheet: 4, pipe: 2 }, 2],
  ["flow_valve", L, "hydraulics", { metal_sheet: 4, pipe: 2, circuit: 1 }, 2],
  ["fluid_splitter", L, "hydraulics", { metal_sheet: 6, pipe: 4, circuit: 2 }],
  ["pipe_cross", L, "hydraulics", { metal_sheet: 4, pipe: 4 }, 2],
  ["distiller", E, "distillation", { concrete: 30, metal_sheet: 40, alloy: 12, pipe: 30, circuit: 16 }],
  ["fuel_gen", P, "distillation", { casing: 16, alloy: 16, copper_wire: 40, concrete: 20 }],
  ["packager", L, "liquid_logistics", { metal_sheet: 16, casing: 6, circuit: 10, pipe: 8 }],
  ["unpackager", L, "liquid_logistics", { metal_sheet: 16, casing: 6, circuit: 10, pipe: 8 }],
  ["fluid_dock", L, "liquid_logistics", { steel_beam: 20, casing: 10, pipe: 16, circuit: 12 }],
  ["tank_wagon", L, "liquid_logistics", { metal_sheet: 30, casing: 8, steel_beam: 12 }],
  ["polymer_plant", E, "polymers", { casing: 10, metal_sheet: 24, concrete: 16, circuit: 16 }],
  ["cable", OLD, "polymers", { insulated_cable: 4 }, 16, "insulated_wiring"],
  ["belt2", OLD, "polymers", { rubber: 4, alloy: 2 }, 12, "rubber_belt"],
  ["rail", OLD, "polymers", { composite: 4, alloy: 4 }, 48, "composite_rail"],
  ["cracker", E, "petrochem", { casing: 12, alloy: 20, concrete: 20, pipe: 20 }],
  ["chem_plant", E, "petrochem", { casing: 12, alloy: 16, quartz: 20, advanced_circuit: 8 }],
  ["treatment", E, "petrochem", { concrete: 30, metal_sheet: 20, pipe: 16, circuit: 8 }],
  ["oil_derrick", E, "petrochem", { casing: 12, alloy: 16, concrete: 20, advanced_circuit: 6 }],
  ["tank3", L, "petrochem", { metal_sheet: 60, casing: 12, concrete: 30, alloy: 16 }],
  ["pipe3", OLD, "petrochem", { gasket: 2, alloy: 4 }, 8, "sealed_pipe"],
  ["fuel_refinery", E, "fuels", { casing: 12, gasket: 12, alloy: 16, advanced_circuit: 8 }],
  ["gas_turbine", P, "fuels", { casing: 20, motor: 6, gasket: 12, advanced_circuit: 12 }],
  ["fuel_station", L, "fuels", { metal_sheet: 12, gasket: 4, pipe: 6, circuit: 6 }],
  ["electrolyzer", E, "electrochem", { insulated_cable: 30, casing: 12, catalyst: 4, advanced_circuit: 12 }],
  ["combined", P, "combined_cycle", { composite: 24, motor: 16, casing: 40, concrete: 60, advanced_circuit: 24 }],
  ["booster2", L, "combined_cycle", { motor: 4, gasket: 8, casing: 8, advanced_circuit: 4 }],
  ["oil_platform", E, "combined_cycle", { composite: 30, casing: 30, motor: 12, concrete: 60, advanced_circuit: 16 }],
  ["tank4", L, "combined_cycle", { composite: 20, casing: 30, concrete: 80, gasket: 24 }],
];

/** Fabrication recipes of G11: every machine kit, the containers, the tank wagon and second ways to old parts. */
export const PETRO_RECIPES: Recipe[] = ROWS.map(([output, category, tech, inputs, count = 1, id = output]) => ({
  ...{ id, output, category, tech, count, inputs },
  seconds: Math.min(24, 3 + Math.ceil(Object.values(inputs).reduce((n, v) => n + (v ?? 0), 0) / 12)),
}));
