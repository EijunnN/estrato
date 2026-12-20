import { GRAVITY_ITEMS } from "../gravity/catalog";
import { GRID_ITEMS } from "../grid/catalog";
import { HORIZON_ITEMS } from "../horizon/catalog";
import { INDUSTRIAL_ITEMS } from "../hydraulics/catalog";
import { EN_ITEMS } from "../i18n/catalog/en/items";
import { localize } from "../i18n/localize";
import { MILL_ITEMS } from "../mills/items";
import { goods } from "../orbit/catalog";
import { PETRO_ITEMS } from "../petro/items";
import { SCIENCE_ITEMS } from "../physics/catalog";
import { ENERGY_ITEMS } from "../physics/energy";
/** Item & resource registry. Data-driven so future ores/parts are just entries (machine kits in catalog/kits.ts). */

import { LOGIC_ITEMS } from "../logic/catalog";
import { MANUFACTURING_ITEMS } from "../manufacturing/catalog";
import { OVERCLOCK_ITEMS } from "../overclock/catalog";
import { REFINING_ITEMS } from "../refining/catalog";
import { ROBOT_ITEMS } from "../robots/catalog";
import { TRAIN_ITEMS } from "../trains/catalog";
import { UTILITY_ITEMS } from "../utility/catalog";
import { DRONE_ITEMS } from "./catalog/drones";
import { KITS } from "./catalog/kits";
import { LOGISTICS_ITEMS } from "./catalog/logistics";
import { POWER_ITEMS } from "./catalog/power";
import { STRUCTURE_ITEMS } from "./catalog/structures";
import { SURVIVAL } from "./catalog/survival";

/**
 * resource: gathered; part: made and used up building; machine: a placeable kit (see machines.ts); gear: worn in a
 * suit slot; structure: a building piece (foundation, ramp, wall: see structures.ts).
 */
export type ItemKind = "resource" | "part" | "machine" | "gear" | "structure";
/** Where on the suit a gear item is worn. */
export type GearSlot = "face" | "back" | "hands";

/** An item as written in the table below (its id is its key). */
export interface ItemBody {
  name: string;
  /** Short label for tight UI (wrist screen, slots). */
  short: string;
  description: string;
  kind: ItemKind;
  stackSize: number;
  /** UI accent color (hex). */
  color: string;
  /** Energy released when burned (MJ per unit). Undefined = not a fuel. */
  fuelMJ?: number;
  /** Gear: the suit slot it goes in. */
  slot?: GearSlot;
}

const DEFS = {
  ferrite_ore: {
    name: "Mena de Ferrita",
    short: "Ferrita",
    description: "Roca densa con vetas metálicas. Base de casi toda la industria.",
    kind: "resource",
    stackSize: 100,
    color: "#e0773a",
  },
  coal: {
    name: "Carbón",
    short: "Carbón",
    description: "Antracita negra y brillante. El combustible más denso: un bloque mueve un generador mucho tiempo.",
    kind: "resource",
    stackSize: 100,
    color: "#383c44",
    fuelMJ: 120,
  },
  branches: {
    name: "Ramas",
    short: "Ramas",
    description: "Madera seca del suelo o de los árboles que talas. Combustible básico para generadores.",
    kind: "resource",
    stackSize: 200,
    color: "#b58a55",
    fuelMJ: 8,
  },
  logs: {
    name: "Troncos",
    short: "Troncos",
    description: "Madera maciza de árboles talados. Arde mucho más que las ramas. Los árboles no vuelven a crecer.",
    kind: "resource",
    stackSize: 100,
    color: "#8a5a32",
    fuelMJ: 40,
  },
  ferrite_ingot: {
    name: "Lingote de Ferrita",
    short: "Ling. Ferrita",
    description: "Ferrita fundida y colada en barras. Material de las máquinas más avanzadas.",
    kind: "part",
    stackSize: 100,
    color: "#d9a066",
  },
  copper_ore: {
    name: "Mena de Cobre",
    short: "Cobre",
    description: "Roca oscura con vetas de malaquita verde. Fundida da cobre, el metal de la electrónica.",
    kind: "resource",
    stackSize: 100,
    color: "#48b89a",
  },
  copper_ingot: {
    name: "Lingote de Cobre",
    short: "Ling. Cobre",
    description: "Cobre fundido en barras: blando y conductor. Con ferrita se ensambla en circuitos.",
    kind: "part",
    stackSize: 100,
    color: "#e37e4a",
  },
  steel_beam: {
    name: "Viga de Acero",
    short: "Viga",
    description: "Perfil en H de acero: ferrita aleada con carbón en el ensamblador. Estructura pesada.",
    kind: "part",
    stackSize: 100,
    color: "#7d8ea3",
  },
  circuit: {
    name: "Circuito",
    short: "Circuito",
    description: "Placa con pistas de cobre sobre un soporte de ferrita. La base de toda máquina inteligente.",
    kind: "part",
    stackSize: 100,
    color: "#4ad98b",
  },
  cable: {
    name: "Cable",
    short: "Cable",
    description:
      "Rollo de 4 m de cable conductor. Une un generador con una máquina: cuanto más lejos, más rollos (máx. 30 m por tramo).",
    kind: "part",
    stackSize: 100,
    color: "#e8b04a",
  },
  belt: {
    name: "Cinta transportadora",
    short: "Cinta",
    description:
      "Tramo de cinta de 2 m. Une la salida de una máquina con la entrada de otra y lleva los objetos solos; en el suelo se apoya en soportes.",
    kind: "part",
    stackSize: 200,
    color: "#d9a441",
  },
  pipe: {
    name: "Tubería",
    short: "Tubería",
    description:
      "Mk.1 · 300 L/min. Tramo de acero de 2 m. Lleva agua o gas (nunca los dos en la misma red) de bombas y colectores a turbinas, tanques, refinerías y reactores; en tierra se apoya en soportes.",
    kind: "part",
    stackSize: 200,
    color: "#4da6e8",
  },
  ...SURVIVAL,
  ...KITS,
  ...LOGISTICS_ITEMS,
  ...INDUSTRIAL_ITEMS,
  ...POWER_ITEMS,
  ...DRONE_ITEMS,
  ...TRAIN_ITEMS,
  ...REFINING_ITEMS,
  ...MANUFACTURING_ITEMS,
  ...OVERCLOCK_ITEMS,
  ...STRUCTURE_ITEMS,
  ...UTILITY_ITEMS,
  ...GRID_ITEMS,
  ...LOGIC_ITEMS,
  ...goods,
  ...HORIZON_ITEMS,
  ...SCIENCE_ITEMS,
  ...ENERGY_ITEMS,
  ...GRAVITY_ITEMS,
  ...ROBOT_ITEMS,
  ...MILL_ITEMS,
  ...PETRO_ITEMS,
} satisfies Record<string, ItemBody>;

export type ItemId = keyof typeof DEFS;
export interface ItemDef extends ItemBody {
  id: ItemId;
}

export const ITEMS: Record<ItemId, ItemDef> = localize(
  "items",
  Object.fromEntries(Object.entries(DEFS).map(([id, def]) => [id, { id, ...def }])) as Record<ItemId, ItemDef>,
  { en: EN_ITEMS },
  ["name", "short", "description"],
);

/** True for a real item id (never a prototype key like "toString"): use on anything from the network. */
export const isItemId = (x: unknown): x is ItemId => typeof x === "string" && Object.hasOwn(ITEMS, x);
