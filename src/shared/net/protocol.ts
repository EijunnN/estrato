/**
 * Wire protocol. Hot path (player state / snapshots): compact binary frames.
 * Events (join, mining, inventory…): JSON text frames, low frequency.
 */
import type { ItemId } from "../data/items";
import type { StructureState } from "../data/structures";
import type { TechState } from "../data/tech";
import type { BeltState, BuildClientMsg, BuildServerMsg, CableState, MachineState } from "./buildMsgs";
import type { PipeClientMsg, PipeServerMsg, PipeState } from "./pipeMsgs";
import type { StructureClientMsg, StructureServerMsg } from "./structureMsgs";
import type { GearState, SurvivalClientMsg, SurvivalServerMsg } from "./survivalMsgs";
import type { TechClientMsg, TechServerMsg } from "./techMsgs";

// ---------- Binary ----------

export enum BinOp {
  ClientState = 1,
  Snapshot = 2,
}

export enum PlayerFlags {
  Grounded = 1 << 0,
  Crouching = 1 << 1,
  Sprinting = 1 << 2,
  Mining = 1 << 3,
  Holstered = 1 << 4,
  /** Wears a respirator (set by the server in snapshots). */
  Masked = 1 << 5,
  /** Wears a jetpack (server-set); firing it (client-sent, kept only while worn). */
  Jetpack = 1 << 6,
  Thrusting = 1 << 7,
}

export interface PlayerNetState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  flags: number;
}

const CLIENT_STATE_SIZE = 1 + 4 * 5 + 1;

export function encodeClientState(s: PlayerNetState, buf = new ArrayBuffer(CLIENT_STATE_SIZE)): ArrayBuffer {
  const v = new DataView(buf);
  v.setUint8(0, BinOp.ClientState);
  v.setFloat32(1, s.x, true);
  v.setFloat32(5, s.y, true);
  v.setFloat32(9, s.z, true);
  v.setFloat32(13, s.yaw, true);
  v.setFloat32(17, s.pitch, true);
  v.setUint8(21, s.flags);
  return buf;
}

export function decodeClientState(buf: ArrayBuffer | Uint8Array): PlayerNetState | null {
  const v = toView(buf);
  if (v.byteLength !== CLIENT_STATE_SIZE || v.getUint8(0) !== BinOp.ClientState) return null;
  const s = {
    x: v.getFloat32(1, true),
    y: v.getFloat32(5, true),
    z: v.getFloat32(9, true),
    yaw: v.getFloat32(13, true),
    pitch: v.getFloat32(17, true),
    flags: v.getUint8(21),
  };
  if (![s.x, s.y, s.z, s.yaw, s.pitch].every(Number.isFinite)) return null;
  return s;
}

const SNAP_HEADER = 1 + 8 + 1;
const SNAP_ENTRY = 2 + 4 * 5 + 1;

export interface SnapshotEntry extends PlayerNetState {
  id: number;
}

export function encodeSnapshot(time: number, entries: SnapshotEntry[]): Uint8Array {
  const buf = new ArrayBuffer(SNAP_HEADER + SNAP_ENTRY * entries.length);
  const v = new DataView(buf);
  v.setUint8(0, BinOp.Snapshot);
  v.setFloat64(1, time, true);
  v.setUint8(9, entries.length);
  let o = SNAP_HEADER;
  for (const e of entries) {
    v.setUint16(o, e.id, true);
    v.setFloat32(o + 2, e.x, true);
    v.setFloat32(o + 6, e.y, true);
    v.setFloat32(o + 10, e.z, true);
    v.setFloat32(o + 14, e.yaw, true);
    v.setFloat32(o + 18, e.pitch, true);
    v.setUint8(o + 22, e.flags);
    o += SNAP_ENTRY;
  }
  return new Uint8Array(buf);
}

export function decodeSnapshot(buf: ArrayBuffer | Uint8Array): { time: number; entries: SnapshotEntry[] } | null {
  const v = toView(buf);
  if (v.byteLength < SNAP_HEADER || v.getUint8(0) !== BinOp.Snapshot) return null;
  const time = v.getFloat64(1, true);
  const n = v.getUint8(9);
  if (v.byteLength !== SNAP_HEADER + n * SNAP_ENTRY) return null;
  const entries: SnapshotEntry[] = [];
  let o = SNAP_HEADER;
  for (let i = 0; i < n; i++) {
    entries.push({
      id: v.getUint16(o, true),
      x: v.getFloat32(o + 2, true),
      y: v.getFloat32(o + 6, true),
      z: v.getFloat32(o + 10, true),
      yaw: v.getFloat32(o + 14, true),
      pitch: v.getFloat32(o + 18, true),
      flags: v.getUint8(o + 22),
    });
    o += SNAP_ENTRY;
  }
  return { time, entries };
}

function toView(buf: ArrayBuffer | Uint8Array): DataView {
  return buf instanceof Uint8Array ? new DataView(buf.buffer, buf.byteOffset, buf.byteLength) : new DataView(buf);
}

// ---------- JSON events ----------

export type { BeltItem, BeltState, CableState, GhostState, MachineOp, MachineState } from "./buildMsgs";
export type { PipeState } from "./pipeMsgs";
export type { GearState, HealthState } from "./survivalMsgs";

export interface PlayerInfo {
  id: number;
  name: string;
  /** Suit accent hue 0..360. */
  hue: number;
}

export type Inventory = Partial<Record<ItemId, number>>;

/** A player's fabrication queue: recipe ids in order, seconds spent on the first. */
export interface QueueState {
  jobs: string[];
  elapsed: number;
}

export type ClientMsg =
  | { t: "hello"; name: string; hue: number }
  | { t: "mine"; node: number }
  | { t: "pickup"; id: number }
  | { t: "craft"; recipe: string; count: number }
  | { t: "cancel"; slot: number }
  | { t: "ping"; id: number }
  | BuildClientMsg
  | PipeClientMsg
  | SurvivalClientMsg
  | TechClientMsg
  | StructureClientMsg;

export type ServerMsg =
  | {
      t: "welcome";
      id: number;
      room: string;
      seed: number;
      time: number;
      players: PlayerInfo[];
      nodes: Array<[id: number, amount: number]>;
      /** Branch piles currently taken (all others are available). */
      taken: number[];
      inventory: Inventory;
      /** What the player wears. */
      gear: GearState;
      machines: MachineState[];
      cables: CableState[];
      belts: BeltState[];
      pipes: PipeState[];
      /** Trees cut down so far (they never regrow). */
      felled: number[];
      /** The room's research. */
      tech: TechState;
      structures: StructureState[];
      day: number; // the room's solar clock, 0..1 (dayCycle.ts)
    }
  | { t: "join"; player: PlayerInfo }
  | { t: "leave"; id: number }
  | { t: "node"; id: number; amount: number }
  | { t: "hit"; player: number; node: number; ok: boolean }
  | { t: "taken"; id: number; by: number }
  | { t: "respawn"; ids: number[] }
  | { t: "inv"; inventory: Inventory }
  | { t: "queue"; queue: QueueState }
  | { t: "pong"; id: number; time: number }
  | { t: "error"; message: string }
  | BuildServerMsg
  | PipeServerMsg
  | SurvivalServerMsg
  | TechServerMsg
  | StructureServerMsg;
