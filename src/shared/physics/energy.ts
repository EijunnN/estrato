import { HALF_PI, machine } from "../data/catalog/machineDef";
import type { ItemBody } from "../data/items";
import type { Recipe } from "../data/recipes";

export type Plant = "fusion" | "annihilator";
/** A generator's output for a display: plants read in MW ("7.2 / 12 MW"), everything smaller in kW. */
export const powerText = (kw: number, max: number) =>
  max >= 10000 ? `${(kw / 1000).toFixed(1)} / ${max / 1000} MW` : `${Math.round(kw)} / ${max} kW`;
export const isPlant = (type: string): type is Plant => type === "fusion" || type === "annihilator";
export const ENERGY_ITEMS = {
  fusion: {
    name: "Central de fusión",
    short: "Fusión",
    description: "12 MW sin residuos. Conecta agua y alimenta con celdas de fusión por cinta.",
    kind: "machine",
    stackSize: 5,
    color: "#ffac49",
  },
  annihilator: {
    name: "Central de antimateria",
    short: "Antimateria",
    description: "36 MW sin residuos. Consume cápsulas de antimateria y agua según la demanda.",
    kind: "machine",
    stackSize: 5,
    color: "#e08bff",
  },
  fusion_cell: {
    name: "Celda de fusión",
    short: "Celda F",
    description: "El ensamblador combina helio-3 y refrigerante para alimentar la central de fusión.",
    kind: "part",
    stackSize: 50,
    color: "#ffb349",
    fuelMJ: 1440,
  },
  antimatter: {
    name: "Cápsula de antimateria",
    short: "Cápsula AM",
    description:
      "Combina materia estabilizada y un núcleo cuántico en el ensamblador. Alimenta la central de antimateria.",
    kind: "part",
    stackSize: 20,
    color: "#e18aff",
    fuelMJ: 10800,
  },
} satisfies Record<string, ItemBody>;

function plant(type: Plant, outputKW: number, height: number, rate: number) {
  return machine({
    type,
    item: type,
    name: ENERGY_ITEMS[type].name,
    outputKW,
    height,
    rate,
    radius: 4.1,
    capacity: 16,
    tank: 100,
    maxLinks: 4,
    pipeLinks: 2,
    ports: [{ kind: "in", x: 0, y: 0.9, z: -3.6, yaw: Math.PI }],
    pipePort: { x: 3.6, y: 1.2, z: 0, yaw: HALF_PI },
  });
}
export const PLANTS = { fusion: plant("fusion", 12000, 7.6, 4), annihilator: plant("annihilator", 36000, 10, 8) };
export const ENERGY_RECIPES: Recipe[] = [
  {
    id: "fusion",
    output: "fusion",
    inputs: { heavy_frame: 12, superconductor: 16, quantum_core: 2 },
    category: "power",
    tech: "energy",
    count: 1,
    seconds: 10,
  },
  {
    id: "annihilator",
    output: "annihilator",
    inputs: { heavy_frame: 20, superconductor: 32, quantum_core: 6, stable_matter: 12 },
    category: "power",
    tech: "energy",
    count: 1,
    seconds: 14,
  },
];
