import type { ItemId } from "./items";

/** Placeable machines: footprint, power and storage. Pure data shared by client and server. */

export type MachineType =
  | "extractor"
  | "generator"
  | "pole"
  | "smelter"
  | "storage"
  | "support"
  | "splitter"
  | "merger"
  | "assembler";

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
  /**
   * Internal storage: ore (extractors), fuel items (generators), input and output each (smelters), all items
   * (storage); assemblers hold this much of each ingredient and of what they make.
   */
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

/** Splitter and merger mouths: the lip of each side of a 2.4 m box (back -Z, front +Z, ±X). */
const SIDES = {
  back: { x: 0, y: 0.9, z: -1.2, yaw: Math.PI },
  front: { x: 0, y: 0.9, z: 1.2, yaw: 0 },
  px: { x: 1.2, y: 0.9, z: 0, yaw: HALF_PI },
  nx: { x: -1.2, y: 0.9, z: 0, yaw: -HALF_PI },
};

type Required = Pick<MachineDef, "type" | "item" | "name" | "radius" | "height">;
/** A machine that needs no power, holds nothing and takes no belt unless `d` says otherwise. */
const machine = (d: Required & Partial<MachineDef>): MachineDef => ({
  ...{ drawKW: 0, outputKW: 0, capacity: 0, rate: 0, onDeposit: false, maxLinks: 0, ports: [] },
  ...d,
});

/** Splitter / merger: belt pieces that need no power, holding one item, served in turn (server/belts/routers.ts). */
const router = (type: "splitter" | "merger", name: string, ports: ItemPort[]): MachineDef =>
  machine({ type, item: type, name, radius: 1.35, height: 1.9, capacity: 1, ports });

export const MACHINES: Record<MachineType, MachineDef> = {
  extractor: machine({
    ...{ type: "extractor", item: "extractor", name: "Extractor", radius: 2.93, height: 6.7 },
    ...{ drawKW: 90, capacity: 60, rate: 0.5, onDeposit: true, maxLinks: 1 },
    ports: [{ kind: "out", x: 3.23, y: 0.9, z: -0.48, yaw: HALF_PI }],
  }),
  generator: machine({
    ...{ type: "generator", item: "generator", name: "Generador de combustión", radius: 2.4, height: 5.3 },
    ...{ outputKW: 240, capacity: 40, maxLinks: 4 },
    ports: [{ kind: "in", x: -0.83, y: 0.9, z: 1.57, yaw: 0 }],
  }),
  pole: machine({ type: "pole", item: "pole", name: "Poste eléctrico", radius: 0.65, height: 7.5, maxLinks: 4 }),
  smelter: machine({
    ...{ type: "smelter", item: "smelter", name: "Fundidora", radius: 2.48, height: 5.6 },
    ...{ drawKW: 60, capacity: 60, maxLinks: 1 },
    ports: [
      { kind: "in", x: -2.56, y: 0.9, z: 0, yaw: -HALF_PI },
      { kind: "out", x: 2.56, y: 0.9, z: 0, yaw: HALF_PI },
    ],
  }),
  storage: machine({
    ...{ type: "storage", item: "storage", name: "Almacén", radius: 2.31, height: 3.65, capacity: 600 },
    ports: [
      { kind: "in", x: -2.39, y: 0.9, z: 0, yaw: -HALF_PI },
      { kind: "out", x: 2.39, y: 0.9, z: 0, yaw: HALF_PI },
    ],
  }),
  // A belt stand: placed while laying belt (it costs one belt), it passes items straight on (holds one).
  support: machine({
    ...{ type: "support", item: "belt", name: "Soporte de cinta", radius: 0.45, height: 1.3, capacity: 1 },
    ports: [
      { kind: "in", x: 0, y: 0.9, z: -0.25, yaw: Math.PI },
      { kind: "out", x: 0, y: 0.9, z: 0.25, yaw: 0 },
    ],
  }),
  splitter: router("splitter", "Divisor", [
    { kind: "in", ...SIDES.back },
    { kind: "out", ...SIDES.front },
    { kind: "out", ...SIDES.px },
    { kind: "out", ...SIDES.nx },
  ]),
  merger: router("merger", "Unificador", [
    { kind: "in", ...SIDES.back },
    { kind: "in", ...SIDES.px },
    { kind: "in", ...SIDES.nx },
    { kind: "out", ...SIDES.front },
  ]),
  // Two ingredient mouths side by side on -X, the part comes out on +X (its screen is on the +Z front).
  assembler: machine({
    ...{ type: "assembler", item: "assembler", name: "Ensamblador", radius: 3.1, height: 5 },
    ...{ drawKW: 120, capacity: 60, maxLinks: 1 },
    ports: [
      { kind: "in", x: -3.2, y: 0.9, z: -1.1, yaw: -HALF_PI },
      { kind: "in", x: -3.2, y: 0.9, z: 1.1, yaw: -HALF_PI },
      { kind: "out", x: 3.2, y: 0.9, z: 0, yaw: HALF_PI },
    ],
  }),
};

/** Machine placed by each machine kit (if any; belt supports are placed while laying belt, not from here). */
export const MACHINE_FOR_ITEM: Partial<Record<ItemId, MachineType>> = {
  extractor: "extractor",
  generator: "generator",
  pole: "pole",
  smelter: "smelter",
  storage: "storage",
  splitter: "splitter",
  merger: "merger",
  assembler: "assembler",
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
