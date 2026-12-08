import type { ItemId } from "./items";

/** Placeable machines: footprint, power and storage. Pure data shared by client and server. */

export type MachineType = "extractor" | "generator" | "pole";

export interface MachineDef {
  type: MachineType;
  /** Inventory item consumed when placed (and returned when dismantled). */
  item: ItemId;
  name: string;
  /** Footprint radius (m) for placement overlap and collision. */
  radius: number;
  height: number;
  /** Power drawn while working (kW); generators produce instead. */
  drawKW: number;
  outputKW: number;
  /** Internal storage (units of output ore, or fuel items for generators). */
  capacity: number;
  /** Ore per second while powered (extractors). */
  rate: number;
  /** Must sit centered on a free ore deposit. */
  onDeposit: boolean;
  /** Cables that can end on it. */
  maxLinks: number;
}

export const MACHINES: Record<MachineType, MachineDef> = {
  extractor: {
    type: "extractor",
    item: "extractor",
    name: "Extractor",
    radius: 1.95,
    height: 3.7,
    drawKW: 90,
    outputKW: 0,
    capacity: 60,
    rate: 0.5,
    onDeposit: true,
    maxLinks: 1,
  },
  generator: {
    type: "generator",
    item: "generator",
    name: "Generador de combustión",
    radius: 1.45,
    height: 3.2,
    drawKW: 0,
    outputKW: 240,
    capacity: 40,
    rate: 0,
    onDeposit: false,
    maxLinks: 4,
  },
  pole: {
    type: "pole",
    item: "pole",
    name: "Poste eléctrico",
    radius: 0.45,
    height: 5.2,
    drawKW: 0,
    outputKW: 0,
    capacity: 0,
    rate: 0,
    onDeposit: false,
    maxLinks: 4,
  },
};

/** Machine placed by each machine item (if any). */
export const MACHINE_FOR_ITEM: Partial<Record<ItemId, MachineType>> = {
  extractor: "extractor",
  generator: "generator",
  pole: "pole",
};

/** The machine an item places, if any (safe for untrusted strings). */
export const machineFor = (item: unknown): MachineType | undefined =>
  typeof item === "string" && Object.hasOwn(MACHINE_FOR_ITEM, item) ? MACHINE_FOR_ITEM[item as ItemId] : undefined;

/** Max distance from the player to where they build. */
export const BUILD_REACH = 14;
/** An extractor snaps to a deposit whose center is within this distance of the aim point. */
export const DEPOSIT_SNAP = 2.5;
