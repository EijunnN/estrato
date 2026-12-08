/** Item & resource registry. Data-driven so future ores/parts are just entries. */

export type ItemId =
  | "ferrite_ore"
  | "coal"
  | "branches"
  | "logs"
  | "ferrite_ingot"
  | "cable"
  | "belt"
  | "extractor"
  | "generator"
  | "pole"
  | "smelter"
  | "storage";

/** resource: gathered; part: made and used up building; machine: a placeable kit (see machines.ts). */
export type ItemKind = "resource" | "part" | "machine";

export interface ItemDef {
  id: ItemId;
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
}

export const ITEMS: Record<ItemId, ItemDef> = {
  ferrite_ore: {
    id: "ferrite_ore",
    name: "Mena de Ferrita",
    short: "Ferrita",
    description: "Roca densa con vetas metálicas. Base de casi toda la industria.",
    kind: "resource",
    stackSize: 100,
    color: "#e0773a",
  },
  coal: {
    id: "coal",
    name: "Carbón",
    short: "Carbón",
    description: "Antracita negra y brillante. El combustible más denso: un bloque mueve un generador mucho tiempo.",
    kind: "resource",
    stackSize: 100,
    color: "#383c44",
    fuelMJ: 120,
  },
  branches: {
    id: "branches",
    name: "Ramas",
    short: "Ramas",
    description: "Madera seca del suelo o de los árboles que talas. Combustible básico para generadores.",
    kind: "resource",
    stackSize: 200,
    color: "#b58a55",
    fuelMJ: 15,
  },
  logs: {
    id: "logs",
    name: "Troncos",
    short: "Troncos",
    description: "Madera maciza de árboles talados. Arde mucho más que las ramas. Los árboles no vuelven a crecer.",
    kind: "resource",
    stackSize: 100,
    color: "#8a5a32",
    fuelMJ: 70,
  },
  ferrite_ingot: {
    id: "ferrite_ingot",
    name: "Lingote de Ferrita",
    short: "Lingote",
    description: "Ferrita fundida y colada en barras. Material de las máquinas más avanzadas.",
    kind: "part",
    stackSize: 100,
    color: "#d9a066",
  },
  cable: {
    id: "cable",
    name: "Cable",
    short: "Cable",
    description:
      "Rollo de 4 m de cable conductor. Une un generador con una máquina: cuanto más lejos, más rollos (máx. 30 m por tramo).",
    kind: "part",
    stackSize: 100,
    color: "#e8b04a",
  },
  extractor: {
    id: "extractor",
    name: "Extractor",
    short: "Extractor",
    description:
      "Perforadora automática. Se ancla sobre un yacimiento (ferrita o carbón) y extrae su mineral mientras tenga energía.",
    kind: "machine",
    stackSize: 10,
    color: "#ffb43a",
  },
  generator: {
    id: "generator",
    name: "Generador de combustión",
    short: "Generador",
    description: "Quema ramas, troncos o carbón y alimenta a las máquinas que conectes con cable.",
    kind: "machine",
    stackSize: 10,
    color: "#ff6a3a",
  },
  pole: {
    id: "pole",
    name: "Poste eléctrico",
    short: "Poste",
    description: "Mástil de ferrita con aisladores. Lleva la energía lejos tramo a tramo: hasta 4 cables por poste.",
    kind: "machine",
    stackSize: 50,
    color: "#7fd6ff",
  },
  belt: {
    id: "belt",
    name: "Cinta transportadora",
    short: "Cinta",
    description:
      "Tramo de cinta de 2 m. Une la salida de una máquina con la entrada de otra y lleva los objetos solos; en el suelo se apoya en soportes.",
    kind: "part",
    stackSize: 200,
    color: "#d9a441",
  },
  smelter: {
    id: "smelter",
    name: "Fundidora",
    short: "Fundidora",
    description: "Horno eléctrico. Funde mena de ferrita en lingotes mientras su red tenga energía.",
    kind: "machine",
    stackSize: 10,
    color: "#ff8f4a",
  },
  storage: {
    id: "storage",
    name: "Almacén",
    short: "Almacén",
    description: "Contenedor blindado compartido: lo que guarda cualquiera lo puede retirar el resto del equipo.",
    kind: "machine",
    stackSize: 10,
    color: "#9fb8cc",
  },
};

/** True for a real item id (never a prototype key like "toString"): use on anything from the network. */
export const isItemId = (x: unknown): x is ItemId => typeof x === "string" && Object.hasOwn(ITEMS, x);

export type ResourceNodeType = "ferrite" | "coal";

export interface ResourceNodeDef {
  type: ResourceNodeType;
  item: ItemId;
  /** Units a node holds when full. */
  capacity: number;
  /** Units regenerated per second when not full. */
  regenPerSec: number;
  /** Deposit crust radius in meters at scale 1 (extractors sit on it). */
  radius: number;
}

export const RESOURCE_NODES: Record<ResourceNodeType, ResourceNodeDef> = {
  ferrite: { type: "ferrite", item: "ferrite_ore", capacity: 60, regenPerSec: 0.25, radius: 3 },
  coal: { type: "coal", item: "coal", capacity: 60, regenPerSec: 0.25, radius: 3 },
};
