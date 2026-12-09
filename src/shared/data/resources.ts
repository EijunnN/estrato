import type { ItemId } from "./items";

/** Resource deposits: what each kind yields and how fast it grows back. Pure data. */

export type ResourceNodeType = "ferrite" | "coal" | "copper" | "titanium" | "uranium";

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
  copper: { type: "copper", item: "copper_ore", capacity: 60, regenPerSec: 0.25, radius: 3 },
  /** Only in toxic zones. */
  titanium: { type: "titanium", item: "titanium_ore", capacity: 60, regenPerSec: 0.25, radius: 3 },
  /** Only far from the base, and radiactive (refining/radiation.ts). */
  uranium: { type: "uranium", item: "uranium_ore", capacity: 60, regenPerSec: 0.25, radius: 3 },
};
