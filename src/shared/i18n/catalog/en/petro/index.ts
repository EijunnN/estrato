import type { PetroPart } from "../../../../petro/items";
import type { PetroType } from "../../../../petro/types";
import type { ItemText } from "../items/types";
import { EN_PETRO } from "./machines";
import { EN_PETRO_PARTS } from "./parts";

const map = <K extends string, V>(
  table: Record<K, [string, string, string]>,
  f: (row: [string, string, string]) => V,
) => Object.fromEntries(Object.entries<[string, string, string]>(table).map(([k, row]) => [k, f(row)])) as Record<K, V>;
const text = ([name, short, description]: [string, string, string]): ItemText => ({ name, short, description });

export const EN_PETRO_ITEMS: Record<PetroType | PetroPart, ItemText> = {
  ...map(EN_PETRO, text),
  ...map(EN_PETRO_PARTS, text),
};
export const EN_PETRO_MACHINES = map(EN_PETRO, ([name]) => ({ name }));
/** One short line per machine (the Codex's role). */
export const EN_PETRO_ROLES: Record<PetroType, string> = {
  oil_pump: "Pumps 120 L/min of crude from a land oil deposit",
  oil_derrick: "Pumps 480 L/min of crude from a land oil deposit",
  oil_platform: "Pumps 1,200 L/min of crude from an offshore deposit",
  distiller: "Splits crude into naphtha, fuel oil and gas at once",
  cracker: "Breaks fuel oil with water into naphtha and gas",
  fuel_refinery: "Refines naphtha into fuel and turbofuel",
  polymer_plant: "Makes plastic, rubber, carbon fiber and resin",
  chem_plant: "Makes acid, lubricant, catalysts and bearings",
  electrolyzer: "Splits water into hydrogen and oxygen",
  treatment: "Cleans wastewater and recovers sulfur",
  packager: "Packs the fluid of its pipe into containers",
  unpackager: "Empties containers into its pipe, returns the drum",
  fuel_gen: "Generates 3.6 MW burning liquid fuels",
  gas_turbine: "Generates 6 MW burning gas or hydrogen",
  combined: "Generates 12 MW from fuel or gas, and water",
  tank2: "Holds 12,000 L of one fluid",
  tank3: "Holds 60,000 L of one fluid",
  tank4: "Holds 240,000 L of one fluid",
  booster: "Lifts fluid 24 m above itself",
  booster2: "Lifts fluid 60 m above itself",
  check_valve: "Lets fluid through one way only",
  flow_valve: "Limits the flow of its line",
  fluid_splitter: "Splits one line into three by priority",
  pipe_cross: "Crosses two lines without mixing them",
  flow_meter: "Measures the real flow of its line",
  pipe_rack: "Carries three lines on a single post",
  fluid_dock: "Loads and unloads tank wagons",
  fuel_station: "Refuels the Rover from its pipe",
};
