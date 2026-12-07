/** Item & resource registry. Data-driven so future ores/parts are just entries. */

export type ItemId = "ferrite_ore" | "branches";

export interface ItemDef {
  id: ItemId;
  name: string;
  description: string;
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
    description: "Roca densa con vetas metálicas. Base de casi toda la industria.",
    stackSize: 100,
    color: "#e0773a",
  },
  branches: {
    id: "branches",
    name: "Ramas",
    description: "Madera seca recogida del suelo. Combustible básico para generadores cuando no hay carbón.",
    stackSize: 200,
    color: "#b58a55",
    fuelMJ: 15,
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
