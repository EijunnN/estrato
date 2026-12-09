import type { MachineDef, MachineType } from "../data/catalog/machineDef";
import { machine } from "../data/catalog/machineDef";
import type { ItemBody } from "../data/items";
import type { Recipe } from "../data/recipes";

/** Utility buildings: towers that serve the base, not production (utility/radar.ts, client/utility/). */
export const UTILITY_TYPES = ["floodlight", "radar_tower"] as const;
export type UtilityType = (typeof UTILITY_TYPES)[number];

export const UTILITY = {
  /** What a working radar tower reveals on the tactical map, around it (m). */
  RADAR_RADIUS: 240,
};

export const UTILITY_ITEMS = {
  floodlight: {
    name: "Torre de iluminación",
    short: "Foco",
    description:
      "Mástil de 11 m con una barra de focos de luz cálida: alumbra de noche una gran parte de la base. 30 kW, se apaga con E.",
    kind: "machine",
    stackSize: 10,
    color: "#ffd98a",
  },
  radar_tower: {
    name: "Torre de radar",
    short: "Radar",
    description:
      "Torre de 14 m con antena giratoria: mientras funciona, el mapa táctico de todo el equipo muestra cada yacimiento y núcleo estrático a 240 m. 120 kW.",
    kind: "machine",
    stackSize: 5,
    color: "#7fe0c0",
  },
} satisfies Record<string, ItemBody>;

export const UTILITY_RECIPES: Recipe[] = [
  {
    ...{ id: "floodlight", tech: "architecture", category: "building", output: "floodlight", count: 1 },
    inputs: { steel_beam: 4, circuit: 2, copper_ingot: 4 },
    seconds: 4,
  },
  {
    ...{ id: "radar_tower", tech: "high_voltage", category: "building", output: "radar_tower", count: 1 },
    inputs: { steel_beam: 10, circuit: 8, copper_ingot: 6, cable: 4 },
    seconds: 6,
  },
];

export const UTILITY_MACHINES = {
  floodlight: machine({
    ...{ type: "floodlight", item: "floodlight", name: "Torre de iluminación", radius: 1, height: 11 },
    ...{ drawKW: 30, maxLinks: 2 },
  }),
  radar_tower: machine({
    ...{ type: "radar_tower", item: "radar_tower", name: "Torre de radar", radius: 2.2, height: 14 },
    ...{ drawKW: 120, maxLinks: 1 },
  }),
} satisfies Partial<Record<MachineType, MachineDef>>;
