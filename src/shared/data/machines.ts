import type { ItemId } from "./items";

/** Placeable machines: footprint, power and storage. Pure data shared by client and server. */

export type MachineType = "extractor" | "generator" | "pole" | "smelter" | "storage" | "support";

/**
 * Where items enter (`in`) or leave (`out`) a machine, for conveyor belts: the
 * center of the mouth's lip in machine space (meters, Y up, before the machine's
 * yaw; all at belt height, 0.9 m, clear of grass), and the way the mouth faces (`yaw` radians, 0 = +Z, π/2 = +X). They
 * match IN_PORT / OUT_PORT in the machine's Blender script (checked by a test).
 */
export interface ItemPort {
  kind: "in" | "out";
  x: number;
  y: number;
  z: number;
  yaw: number;
}

const HALF_PI = Math.PI / 2;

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
  /** Internal storage: ore (extractors), fuel items (generators), input and output each (smelters), all items (storage). */
  capacity: number;
  /** Ore per second while powered (extractors; smelters follow their recipe). */
  rate: number;
  /** Must sit centered on a free ore deposit. */
  onDeposit: boolean;
  /** Cables that can end on it (0 = needs no power). */
  maxLinks: number;
  /** Item mouths for conveyor belts. */
  ports: ItemPort[];
}

export const MACHINES: Record<MachineType, MachineDef> = {
  extractor: {
    type: "extractor",
    item: "extractor",
    name: "Extractor",
    radius: 2.93,
    height: 6.7,
    drawKW: 90,
    outputKW: 0,
    capacity: 60,
    rate: 0.5,
    onDeposit: true,
    maxLinks: 1,
    ports: [{ kind: "out", x: 3.23, y: 0.9, z: -0.48, yaw: HALF_PI }],
  },
  generator: {
    type: "generator",
    item: "generator",
    name: "Generador de combustión",
    radius: 2.4,
    height: 5.3,
    drawKW: 0,
    outputKW: 240,
    capacity: 40,
    rate: 0,
    onDeposit: false,
    maxLinks: 4,
    ports: [{ kind: "in", x: -0.83, y: 0.9, z: 1.57, yaw: 0 }],
  },
  pole: {
    type: "pole",
    item: "pole",
    name: "Poste eléctrico",
    radius: 0.65,
    height: 7.5,
    drawKW: 0,
    outputKW: 0,
    capacity: 0,
    rate: 0,
    onDeposit: false,
    maxLinks: 4,
    ports: [],
  },
  smelter: {
    type: "smelter",
    item: "smelter",
    name: "Fundidora",
    radius: 2.48,
    height: 5.6,
    drawKW: 60,
    outputKW: 0,
    capacity: 60,
    rate: 0,
    onDeposit: false,
    maxLinks: 1,
    ports: [
      { kind: "in", x: -2.56, y: 0.9, z: 0, yaw: -HALF_PI },
      { kind: "out", x: 2.56, y: 0.9, z: 0, yaw: HALF_PI },
    ],
  },
  storage: {
    type: "storage",
    item: "storage",
    name: "Almacén",
    radius: 2.31,
    height: 3.65,
    drawKW: 0,
    outputKW: 0,
    capacity: 600,
    rate: 0,
    onDeposit: false,
    maxLinks: 0,
    ports: [
      { kind: "in", x: -2.39, y: 0.9, z: 0, yaw: -HALF_PI },
      { kind: "out", x: 2.39, y: 0.9, z: 0, yaw: HALF_PI },
    ],
  },
  support: {
    // A belt stand: placed while laying belt (it costs one belt), it passes items straight on (holds one).
    type: "support",
    item: "belt",
    name: "Soporte de cinta",
    radius: 0.45,
    height: 1.3,
    drawKW: 0,
    outputKW: 0,
    capacity: 1,
    rate: 0,
    onDeposit: false,
    maxLinks: 0,
    ports: [
      { kind: "in", x: 0, y: 0.9, z: -0.25, yaw: Math.PI },
      { kind: "out", x: 0, y: 0.9, z: 0.25, yaw: 0 },
    ],
  },
};

/** Machine placed by each machine kit (if any; belt supports are placed while laying belt, not from here). */
export const MACHINE_FOR_ITEM: Partial<Record<ItemId, MachineType>> = {
  extractor: "extractor",
  generator: "generator",
  pole: "pole",
  smelter: "smelter",
  storage: "storage",
};

/** The machine an item places, if any (safe for untrusted strings). */
export const machineFor = (item: unknown): MachineType | undefined =>
  typeof item === "string" && Object.hasOwn(MACHINE_FOR_ITEM, item) ? MACHINE_FOR_ITEM[item as ItemId] : undefined;

/** Max distance from the player to where they build. */
export const BUILD_REACH = 20;
/** Every machine's footing goes this far below its ground point (m): no edge may stand higher above the ground. */
export const SKIRT_DEPTH = 0.8;
/** An extractor snaps to a deposit whose center is within this distance of the aim point. */
export const DEPOSIT_SNAP = 2.5;
