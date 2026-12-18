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
  hydro: {
    name: "Central hidroeléctrica",
    short: "Central hidro",
    description:
      "La marea mueve la rueda día y noche (180–360 kW). Busca agua de al menos 1 m de profundidad y conecta un cable. No necesita bomba, tubería ni combustible.",
    kind: "machine",
    stackSize: 5,
    color: "#31dfd4",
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
  power_tower: {
    name: "Torre de alta tensión",
    short: "Torre AT",
    description:
      "Celosía de acero de 16 m con aisladores de vidrio. Entre dos torres el cable salva vanos de hasta 120 m (30 m con postes y máquinas); hasta 6 cables por torre.",
    kind: "machine",
    stackSize: 10,
    color: "#5fd8ff",
  },
  zipline: {
    name: "Tirolina magnética",
    short: "Tirolina",
    description:
      "Polea magnética de mano. Equipada, junto a un cable pulsa F para engancharte y deslizarte por él a 20 m/s (SHIFT: 28 m/s), saltando de tramo en tramo hacia donde miras.",
    kind: "gear",
    slot: "hands",
    stackSize: 1,
    color: "#7dd8ff",
  },
} satisfies Record<string, ItemBody>;

/** Their blueprints (Fabricar), unlocked by "solar_power"; the cell itself comes out of the assembler (assembling.ts). */
const ROWS: Array<[ItemId, RecipeCategory, Cost, number]> = [
  ["hydro", "power", { power_cell: 4, steel_beam: 18, copper_ingot: 24, circuit: 6 }, 10],
  ["solar", "power", { power_cell: 2, steel_beam: 4, copper_ingot: 6 }, 5],
  ["battery", "power", { power_cell: 3, steel_beam: 6, circuit: 4 }, 6],
  ["jetpack", "gear", { power_cell: 4, steel_beam: 6, circuit: 4 }, 8],
];
/** High voltage (unlocked by "high_voltage"): the tower and the zipline that rides its cables. */
const HIGH_VOLTAGE: Array<[ItemId, RecipeCategory, Cost, number]> = [
  ["power_tower", "power", { steel_beam: 6, copper_ingot: 4, cable: 4 }, 5],
  ["zipline", "gear", { steel_beam: 2, circuit: 3, copper_ingot: 4 }, 5],
];
const recipe =
  (tech: Recipe["tech"]) =>
  ([id, category, inputs, seconds]: (typeof ROWS)[number]): Recipe => ({
    ...{ id, tech, category, output: id, count: 1, inputs, seconds },
  });
export const POWER_RECIPES: Recipe[] = [
  ...ROWS.map(recipe("solar_power")),
  ...HIGH_VOLTAGE.map(recipe("high_voltage")),
];
