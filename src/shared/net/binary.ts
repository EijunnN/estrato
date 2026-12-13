/**
 * The hot path of the wire protocol: player state from each client and the snapshots of everyone the room sends
 * back, as compact binary frames (the JSON events are in protocol.ts, which re-exports all of this).
 */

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
  /** Reading the wrist computer (the R·I·G menu is open). */
  Menu = 1 << 8,
  /** Hanging from a cable by the zipline. */
  Zipline = 1 << 9,
  /** At the wheel of a rover (seated in its cab). */
  Driving = 1 << 10,
}

export interface PlayerNetState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  flags: number;
}

/** Opcode, five floats and the 16 flag bits. */
export const CLIENT_STATE_SIZE = 1 + 4 * 5 + 2;

export function encodeClientState(s: PlayerNetState, buf = new ArrayBuffer(CLIENT_STATE_SIZE)): ArrayBuffer {
  const v = new DataView(buf);
  v.setUint8(0, BinOp.ClientState);
  v.setFloat32(1, s.x, true);
  v.setFloat32(5, s.y, true);
  v.setFloat32(9, s.z, true);
  v.setFloat32(13, s.yaw, true);
  v.setFloat32(17, s.pitch, true);
  v.setUint16(21, s.flags, true);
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
    flags: v.getUint16(21, true),
  };
  if (![s.x, s.y, s.z, s.yaw, s.pitch].every(Number.isFinite)) return null;
  return s;
}

const SNAP_HEADER = 1 + 8 + 1;
const SNAP_ENTRY = 2 + 4 * 5 + 2;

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
    v.setUint16(o + 22, e.flags, true);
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
      flags: v.getUint16(o + 22, true),
    });
    o += SNAP_ENTRY;
  }
  return { time, entries };
}

function toView(buf: ArrayBuffer | Uint8Array): DataView {
  return buf instanceof Uint8Array ? new DataView(buf.buffer, buf.byteOffset, buf.byteLength) : new DataView(buf);
}
