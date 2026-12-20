import type { ItemBody } from "../data/items";
import { PETRO_KITS } from "./catalog/kitItems";

/** [name, short, description, color, fuelMJ?]: a part made by the petrochemical industry (G11). */
type Row = [name: string, short: string, description: string, color: string, fuelMJ?: number];
const PARTS = {
  rubber: ["Caucho sintético", "Caucho", "Gas vulcanizado con azufre en la planta de polímeros.", "#3b3f46"],
  carbon_fiber: [
    "Fibra de carbono",
    "Fibra",
    "Polímero carbonizado con gas: ligera y más rígida que el acero.",
    "#2c3340",
  ],
  insulated_cable: ["Cable aislado", "Cable aisl.", "Hilo de cobre forrado de caucho para alta tensión.", "#ff9a3c"],
  bearing: ["Rodamiento de precisión", "Rodamiento", "Aleación rectificada y engrasada con lubricante.", "#b9c8d4"],
  rotor: ["Rotor industrial", "Rotor ind.", "Eje de acero sobre rodamientos de precisión.", "#8fa6b8"],
  stator: ["Estator", "Estator", "Devanado de cable aislado sobre chapa de ferrita.", "#d98a3d"],
  motor: [
    "Motor eléctrico",
    "Motor eléc.",
    "Rotor y estator: el componente eléctrico de bombas y turbinas.",
    "#4fb8ff",
  ],
  chem_filter: ["Filtro químico", "Filtro", "Cartucho de polímero y carbón activo para tratar aguas.", "#9ad36a"],
  composite: [
    "Compuesto reforzado",
    "Compuesto",
    "Fibra de carbono en resina: estructuras orbitales y marinas.",
    "#5f6f8f",
  ],
  gasket: ["Junta de alta presión", "Junta", "Caucho sobre chapa: sella válvulas, bombas y depósitos.", "#c0392b"],
  catalyst: [
    "Catalizador",
    "Catalizador",
    "Níquel activado con ácido: acelera el craqueo y los combustibles.",
    "#7de0c4",
  ],
  fluid_container: ["Contenedor de fluidos", "Contenedor", "Bidón reutilizable de 50 L para la envasadora.", "#9aa7b3"],
  packed_naphtha: ["Nafta envasada", "Nafta env.", "50 L de nafta en un contenedor.", "#ffd24a", 60],
  packed_heavy_oil: ["Fuelóleo envasado", "Fuelóleo env.", "50 L de fuelóleo pesado en un contenedor.", "#8a4a1c", 75],
  packed_fuel: [
    "Combustible envasado",
    "Combust. env.",
    "50 L de combustible refinado: también reposta el Rover a mano.",
    "#ff7a2e",
    120,
  ],
  packed_turbofuel: [
    "Turbocombustible envasado",
    "Turbo env.",
    "50 L de turbocombustible para vehículos y lanzamientos.",
    "#ff3d6e",
    200,
  ],
  packed_lubricant: [
    "Lubricante envasado",
    "Lubric. env.",
    "50 L de lubricante industrial en un contenedor.",
    "#c9a227",
  ],
  packed_acid: ["Ácido envasado", "Ácido env.", "50 L de ácido sulfúrico en un contenedor sellado.", "#d7ff3a"],
  tank_wagon: [
    "Vagón cisterna",
    "Cisterna",
    "Se engancha a un tren en su estación: 3.000 L de un fluido entre estaciones de líquidos.",
    "#7fd0ff",
  ],
} satisfies Record<string, Row>;

const part = ([name, short, description, color, fuelMJ]: Row): ItemBody => ({
  ...{ name, short, description, color, kind: "part", stackSize: 100 },
  ...(fuelMJ ? { fuelMJ } : {}),
});

export type PetroPart = keyof typeof PARTS;
export const PETRO_PARTS = Object.fromEntries(Object.entries(PARTS).map(([id, r]) => [id, part(r)])) as Record<
  PetroPart,
  ItemBody
>;
export const PETRO_ITEMS = { ...PETRO_PARTS, ...PETRO_KITS };
