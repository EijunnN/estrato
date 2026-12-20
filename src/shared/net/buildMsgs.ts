import type { BeltState } from "../build/beltState";
import type { ItemId } from "../data/items";
import type { MachineType } from "../data/machines";
import type { BeltTier, FilterRule, LiftFloors } from "../data/ports";
import type { PetroFields } from "../fluids/state";
import type { GravityFields } from "../gravity/fields";
import type { BeamFields } from "../horizon/receiver";
import type { FrontierFields } from "../logic/fields";
import type { ThermalFields } from "../physics/cycles";
import type { FluidKind } from "../refining/fluids";
import type { RouteStyle } from "../routing/route";
import type { SupportAt } from "../stacking/stacks";
import type { StationStatus, TrainMode } from "../trains/trainState";
import type { DroneMode, DroneStatus } from "./droneMsgs";

export type { BeltItem, BeltState } from "../build/beltState";

import type { Inventory } from "./protocol";

export interface MachineState extends FrontierFields, ThermalFields, GravityFields, BeamFields, PetroFields {
  id: number;
  type: MachineType;
  gridPriority?: number;
  sector?: number;
  shed?: boolean;
  cutKW?: number;
  meter?: import("../grid/electric").Meter;
  x: number;
  z: number;
  rot: number; // yaw (radians)
  /** Set when it stands on a foundation: the slab's top (else it stands on the ground or the water). */
  y?: number;
  hue: number; // builder's suit hue (accent lights)
  /** Deposit an extractor drills (null for generators). */
  node: number | null;
  /** Extractor: what it drills, from its deposit (ferrite ore, coal…); null for other machines. */
  ore: ItemId | null;
  /** Extractor: ore waiting in the hopper. */
  stored: number;
  /** Generator: fuel items loaded. */
  fuel: Partial<Record<ItemId, number>>;
  /** Generator: MJ left in the item burning now. */
  burn: number;
  working: boolean;
  powered: boolean;
  /** Generator: share of its output in use 0..1. */
  load: number;
  /**
   * Smelter: recipe it runs (id in SMELTING, set by the ore loaded), null when idle and empty.
   * Assembler: the recipe the players picked (id in ASSEMBLING), null until they pick one. Refinery: same (REFINING).
   */
  recipe: string | null;
  /** Smelter: ore waiting to melt. Assembler: both ingredients. */
  input: Inventory;
  /** Smelter / assembler: what it made, waiting to be collected or to leave by belt. */
  output: Inventory;
  /** Smelter / assembler: how far the current cycle is 0..1. */
  progress: number;
  /** Storage: what it holds, shared by the whole team. */
  items: Inventory;
  /**
   * Litres of fluid in it: a pump's water (or a gas collector's gas) ready to send, a turbine's or reactor's water, a
   * refinery's fluid, a tank's contents (which fluid: `fluid`).
   */
  water: number;
  /** Tank: the fluid it holds (null: empty, takes either). Refinery: the fluid its tank holds now. */
  fluid?: FluidKind | null;
  /** Warehouse settings in output order. Missing means unrestricted. */
  outlets?: import("../storage/types").Outlet[];
  /** Smart splitter: the rule of each output (ports 1, 2, 3); all "any" when left out. */
  filters?: [FilterRule, FilterRule, FilterRule];
  /** Lift: carries items down (in at the top, out at the bottom) instead of up. */
  reversed?: boolean;
  /** Lift: how many floors of 4 m it climbs (left out: 1, as before v17). */
  floors?: LiftFloors;
  /** Battery: energy stored (MJ), 0..its capacity. */
  charge?: number;
  /** Power through it now (kW): a solar panel's output in this sun; a battery's + charging, − discharging. Tank: L/s. */
  flow?: number;
  /** Drone port: sends or receives, its channel (1..8), whether a drone is on it, what it is doing (droneMsgs.ts). */
  droneMode?: DroneMode;
  channel?: number;
  hasDrone?: boolean;
  droneStatus?: DroneStatus;
  /** Drone port: seconds of charging left before its drone may fly again. */
  recharge?: number;
  /** Paused by a player (machines in STANDBY_TYPES): it asks for no power, makes nothing and sends no drone. */
  standby?: boolean;
  /** Train station: fills (load) or empties (unload) the trains of its line (1..4); what its train is doing. */
  trainMode?: TrainMode;
  trainLine?: number;
  freight?: import("../freight/config").Freight;
  road?: import("../freight/config").Road;
  receivingTruck?: boolean;
  red?: boolean;
  consist?: string;
  trainStatus?: StationStatus;
  overclock?: 0 | 1 | 2; // Stratic Cores inside (overclock/overclock.ts): 150 % with one, 200 % with two
}

/** A power cable a player ran between two machines (any of them; together they form networks). */
export interface CableState {
  id: number;
  a: number;
  b: number;
  /** Cable items spent (returned when it is removed). */
  cost: number;
}

/**
 * What a player does with a machine from its wrist-menu page: take its output
 * (extractor ore, smelter ingots, assembled parts), fuel a generator or turbine, load ore
 * into a smelter or ingredients into an assembler, pick an assembler's recipe,
 * store or withdraw items in a storage, or dismantle it; `filter` sets a smart splitter's output `port` (0..2) to `rule`,
 * `reverse` swaps which mouth of a lift takes items in (only with no belt on it), `toggle_standby` pauses or resumes a
 * powered machine (STANDBY_TYPES in machines.ts), `drain` empties a fluid tank (its fluid is lost).
 */
export const MACHINE_OPS = [
  ...["take", "fuel", "load", "recipe", "store", "withdraw", "same", "collect"],
  ...["dismantle", "contribute", "filter", "outlet", "gridPriority", "priority", "reverse"],
  ...["toggle_standby", "drain", "limit", "lock", "alarm"],
] as const;
export type MachineOp = (typeof MACHINE_OPS)[number];

/** A teammate's build preview (null item = they left build mode). */
export interface GhostState {
  item: ItemId | null;
  x: number;
  z: number;
  rot: number;
  ok: boolean;
  /** On a foundation: the height it would stand at. */
  y?: number;
}

export type BuildClientMsg =
  /** `y`: height of the point aimed at, to pick between floors; `floors`: how many floors a lift climbs (1..4). */
  | ({ t: "build"; item: ItemId; x: number; z: number; rot: number; y?: number } & {
      precise?: boolean;
      reversed?: boolean;
      floors?: number;
    })
  | ({ t: "ghost" } & GhostState)
  | { t: "mark"; x: number; y: number; z: number }
  /** `count`: how many to take, fuel, load, store or withdraw (all that fits when left out); `recipe`: (op "recipe"). */
  | {
      t: "machine";
      id: number;
      op: MachineOp;
      item?: ItemId;
      count?: number;
      recipe?: string;
      port?: number;
      rule?: FilterRule;
    }
  | { t: "chop"; tree: number }
  /** Run a cable from machine `a` to machine `b`. */
  | { t: "wire"; a: number; b: number }
  /** Place a pole kit (a high-voltage tower with `tower`) at (x, z) and run a cable to it from machine `from`. */
  | { t: "wirePole"; from: number; x: number; z: number; rot: number; tower?: boolean }
  | { t: "unwire"; cable: number }
  /** Lay a belt between two ports (an output and an input, in either order). */
  | { t: "belt"; a: number; aPort: number; b: number; bPort: number; tier?: BeltTier; style?: RouteStyle }
  /** Place a belt support at (x, z), turned toward the span, and lay a belt to it from output port `fromPort` of `from`. */
  | ({ t: "beltSupport"; from: number; fromPort: number; x: number; z: number } & SupportAt)
  | { t: "unbelt"; belt: number }
  /** Turn a belt into a Mk2 (or `tier` 3: a conduit) where it lies, keeping what rides it (pays the new kind, gives the old back). */
  | { t: "upgradeBelt"; belt: number; tier?: BeltTier }
  /** Pick an item off belt `id` by hand (`itemId`: that one; left out: the one nearest its middle). */
  | { t: "belt_take"; id: number; itemId?: number };

export type BuildServerMsg =
  | { t: "machines"; list: MachineState[] }
  | { t: "cables"; list: CableState[] }
  | { t: "uncable"; ids: number[] }
  | { t: "unmachine"; id: number }
  | ({ t: "ghost"; player: number } & GhostState)
  | { t: "mark"; player: number; x: number; y: number; z: number }
  | { t: "built"; ok: boolean; reason?: string }
  /** `end`: where the next cable of a chain starts (the pole just placed, for instance). */
  | { t: "wired"; ok: boolean; reason?: string; end?: number }
  | { t: "chopped"; tree: number; player: number; hits: number; felled: boolean }
  | { t: "belts"; list: BeltState[] }
  | { t: "unbelt"; ids: number[] }
  /** `end`: a support just placed, where the next belt of a chain starts. */
  | { t: "belted"; ok: boolean; reason?: string; end?: number };
