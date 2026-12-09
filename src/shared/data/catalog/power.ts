import type { ItemBody, ItemId } from "../items";
import type { Cost, Recipe, RecipeCategory } from "../recipes";

/** Clean power and flight (unlocked by "Energía Solar y Propulsión"): the power cell and what is built from it. */
export const POWER_ITEMS = {
  power_cell: {
    name: "Celda energética",
    short: "Celda",
    description:
      "Acumulador de titanio con dos circuitos de control. Sale del ensamblador y es el corazón de paneles, baterías y jetpacks.",
    kind: "part",
    stackSize: 50,
    color: "#5cf0d0",
  },
  solar: {
    name: "Panel solar",
    short: "Panel solar",
    description:
      "Campo fotovoltaico inclinado: hasta 120 kW gratis a pleno sol, menos al amanecer y al atardecer, nada de noche. Se usa antes que cualquier combustible.",
    kind: "machine",
    stackSize: 10,
    color: "#4f8dff",
  },
  battery: {
    name: "Batería industrial",
    short: "Batería",
    description:
      "Banco de celdas de 60 MJ. Se carga con lo que le sobra a la red (hasta 180 kW) y la sostiene cuando falta energía (hasta 300 kW): de noche, por ejemplo.",
    kind: "machine",
    stackSize: 10,
    color: "#ffd84a",
  },
  jetpack: {
    name: "Jetpack J-4",
    short: "Jetpack",
    description:
      "Doble propulsor de espalda. Equipado, mantén ESPACIO en el aire para subir o frenar la caída; se recarga al pisar suelo.",
    kind: "gear",
    slot: "back",
    stackSize: 1,
    color: "#ff9a4a",
  },
} satisfies Record<string, ItemBody>;

/** Their blueprints (Fabricar), unlocked by "solar_power"; the cell itself comes out of the assembler (assembling.ts). */
const ROWS: Array<[ItemId, RecipeCategory, Cost, number]> = [
  ["solar", "power", { power_cell: 2, steel_beam: 4, copper_ingot: 6 }, 5],
  ["battery", "power", { power_cell: 3, steel_beam: 6, circuit: 4 }, 6],
  ["jetpack", "gear", { power_cell: 4, steel_beam: 6, circuit: 4 }, 8],
];
export const POWER_RECIPES: Recipe[] = ROWS.map(([id, category, inputs, seconds]) => ({
  ...{ id, tech: "solar_power", category, output: id, count: 1, inputs, seconds },
}));
