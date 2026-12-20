import { machine } from "../data/catalog/machineDef";
import type { ItemBody } from "../data/items";
import type { Recipe } from "../data/recipes";

const data = {
  substation: [
    "Subestación de distribución",
    "Subestación",
    "Distribuye hasta 16 conexiones y muestra demanda, capacidad y cortes en su red.",
    "Distribution substation",
    "Substation",
    "Distributes power across 16 links and monitors demand, capacity and cuts.",
    3.1,
    5.8,
    16,
    0,
    0,
    "#eeae36",
  ],
  transformer: [
    "Transformador de alta tensión",
    "Transformador",
    "Alcanza 240 m entre transformadores, 120 m a torres y 60 m a subestaciones.",
    "High voltage transformer",
    "Transformer",
    "Spans 240 m to a transformer, 120 m to a tower or 60 m to a substation.",
    2.75,
    6.6,
    6,
    0,
    0,
    "#ffa148",
  ],
  breaker: [
    "Interruptor de prioridad",
    "Protección",
    "Conecta entre la fuente y el sector. Elige P1 a P5. P5 se desconecta primero y vuelve al recuperar potencia.",
    "Priority circuit breaker",
    "Breaker",
    "Connect between supply and branch. P5 disconnects first and automatically restores when power returns.",
    0.86,
    2.4,
    2,
    0,
    0,
    "#ff6553",
  ],
  geothermal: [
    "Central geotérmica",
    "Geotérmica",
    "Perfora terreno natural. Genera 0,6–2,4 MW según la temperatura local. Separa pozos 80 m.",
    "Geothermal plant",
    "Geothermal",
    "Drills natural ground. Produces 0.6–2.4 MW depending on local heat. Keep wells 80 m apart.",
    4.2,
    10,
    4,
    2400,
    0,
    "#ff7134",
  ],
  battery_bank: [
    "Banco de baterías industriales",
    "Banco",
    "Almacena 1.200 MJ. Carga hasta 3,6 MW y entrega hasta 6 MW.",
    "Industrial battery bank",
    "Battery bank",
    "Stores 1,200 MJ. Charges at up to 3.6 MW and supplies up to 6 MW.",
    3.25,
    4.6,
    6,
    0,
    1200,
    "#50ebb9",
  ],
  control_room: [
    "Sala de control eléctrico",
    "Control",
    "Supervisa la red conectada y cambia a distancia la prioridad de cada sector.",
    "Grid control room",
    "Control room",
    "Monitor the connected grid and remotely set each sector's priority.",
    3.8,
    5.4,
    4,
    0,
    0,
    "#51d4ff",
  ],
  grid_socket: [
    "Caja de canalización",
    "Canalización",
    "En cimientos o junto a un muro. Conecta dos cajas sobre una superficie continua para integrar el cable.",
    "Conduit junction",
    "Junction",
    "Place on a foundation or beside a wall. Connect two boxes on a continuous surface to embed a cable.",
    0.29,
    0.34,
    4,
    0,
    0,
    "#93b7d1",
  ],
} as const;
export type GridType = keyof typeof data;
export const gridType = (s: string): s is GridType => Object.hasOwn(data, s);
function entries<T>(fn: (key: GridType, row: (typeof data)[GridType]) => T) {
  return Object.fromEntries((Object.keys(data) as GridType[]).map((k) => [k, fn(k, data[k])])) as Record<GridType, T>;
}
export const GRID_ITEMS = entries<ItemBody>((_, [name, short, description, , , , , , , , , color]) => ({
  name,
  short,
  description,
  color,
  stackSize: 10,
  kind: "machine",
}));
export const GRID_EN = entries((_, r) => ({ name: r[3], short: r[4], description: r[5] }));
export const GRID_NAMES = entries((_, r) => ({ name: r[3] }));
export const GRID_ES_ROLES = {
  substation: "Distribuye hasta 16 líneas y mide la demanda",
  transformer: "Enlaza transformadores a 240 m",
  breaker: "Protege el sector según su prioridad P1–P5",
  control_room: "Supervisa la red y controla sus interruptores",
  geothermal: "Genera 600–2400 kW continuos del subsuelo",
  battery_bank: "Almacena 1200 MJ y entrega hasta 6 MW",
  grid_socket: "Integra cableado en muros y cimientos",
} satisfies Record<GridType, string>;
export const GRID_EN_ROLES = {
  substation: "Distributes 16 lines and measures demand",
  transformer: "Links transformers up to 240 m apart",
  breaker: "Protects a branch by priority P1–P5",
  control_room: "Monitors a grid and controls its breakers",
  geothermal: "Generates 600–2400 kW from ground heat",
  battery_bank: "Stores 1200 MJ and supplies up to 6 MW",
  grid_socket: "Routes cables through walls and foundations",
} satisfies Record<GridType, string>;
export const GRID_MACHINES = entries((type, r) =>
  machine({
    type,
    item: type,
    name: r[0],
    radius: r[6],
    height: r[7],
    maxLinks: r[8],
    outputKW: r[9],
    capacity: r[10],
  }),
);
const recipe = (id: GridType, tech: Recipe["tech"], inputs: Recipe["inputs"], seconds = 8): Recipe => ({
  id,
  tech,
  category: "power",
  output: id,
  count: 1,
  inputs,
  seconds,
});
export const GRID_RECIPES = [
  recipe("grid_socket", "solar_power", { cable: 2, copper_ingot: 2 }, 2),
  recipe("substation", "high_voltage", { steel_beam: 16, cable: 24, circuit: 6 }),
  recipe("transformer", "high_voltage", { steel_beam: 16, copper_ingot: 40, cable: 12, circuit: 8 }),
  recipe("breaker", "logic", { power_switch: 1, circuit: 4, cable: 4 }, 4),
  recipe("battery_bank", "manufacturing", { battery: 12, heavy_frame: 4, circuit: 16, power_cell: 24 }, 14),
  recipe("control_room", "logic", { sign_panel: 3, logic_sensor: 2, steel_beam: 24, circuit: 16 }, 12),
  recipe(
    "geothermal",
    "manufacturing",
    { heavy_frame: 12, steel_beam: 36, titanium_ingot: 32, circuit: 24, extractor: 2 },
    18,
  ),
];
