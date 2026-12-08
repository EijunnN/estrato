/** Item & resource registry. Data-driven so future ores/parts are just entries. */

export type ItemId = "ferrite_ore" | "branches" | "logs" | "extractor" | "generator";

/** resource: gathered; machine: a placeable kit (see machines.ts). */
export type ItemKind = "resource" | "machine";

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
  branches: {
    id: "branches",
    name: "Ramas",
    short: "Ramas",
    description: "Madera seca recogida del suelo. Combustible básico para generadores cuando no hay carbón.",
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
  extractor: {
    id: "extractor",
    name: "Extractor",
    short: "Extractor",
    description: "Perforadora automática. Se ancla sobre un yacimiento y extrae mena mientras tenga energía.",
    kind: "machine",
    stackSize: 10,
    color: "#ffb43a",
  },
  generator: {
    id: "generator",
    name: "Generador de combustión",
    short: "Generador",
    description: "Quema ramas o troncos y alimenta a las máquinas cercanas.",
    kind: "machine",
    stackSize: 10,
    color: "#ff6a3a",
  },
};

export type ResourceNodeType = "ferrite";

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
};
