import type { ItemId } from "../data/items";
import type { MachineType } from "../data/machines";

/** A placed machine as the server sees it (sent whole whenever it changes). */
export interface MachineState {
  id: number;
  type: MachineType;
  x: number;
  z: number;
  /** Yaw (radians). */
  rot: number;
  /** Builder's suit hue (accent lights). */
  hue: number;
  /** Deposit an extractor drills (null for generators). */
  node: number | null;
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
}

/** A power cable a player ran between two machines (any of them; together they form networks). */
export interface CableState {
  id: number;
  a: number;
  b: number;
  /** Cable items spent (returned when it is removed). */
  cost: number;
}

/** What a player does with a machine from its wrist-menu page. */
export type MachineOp = "take" | "fuel" | "dismantle";

/** A teammate's build preview (null item = they left build mode). */
export interface GhostState {
  item: ItemId | null;
  x: number;
  z: number;
  rot: number;
  ok: boolean;
}

export type BuildClientMsg =
  | { t: "build"; item: ItemId; x: number; z: number; rot: number }
  | ({ t: "ghost" } & GhostState)
  | { t: "mark"; x: number; y: number; z: number }
  | { t: "machine"; id: number; op: MachineOp; item?: ItemId }
  | { t: "chop"; tree: number }
  /** Run a cable from machine `a` to machine `b`. */
  | { t: "wire"; a: number; b: number }
  /** Place a pole kit at (x, z) and run a cable to it from machine `from`. */
  | { t: "wirePole"; from: number; x: number; z: number; rot: number }
  | { t: "unwire"; cable: number };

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
  | { t: "chopped"; tree: number; player: number; hits: number; felled: boolean };
