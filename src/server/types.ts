import { type ClientMsg, decodeClientState } from "../shared/net/protocol";
import type { RoomKeys } from "./access/roomAccess";
import type { ServerPlayer } from "./state/players";

export interface SocketData {
  room: string;
  playerId: number;
  /** Asked for a sandbox room (`/ws?room=…&sandbox=1`). */
  sandbox?: boolean;
  /** The language asked for when connecting (`&lang=en`), for what is said before the hello. */
  lang?: string;
}

/**
 * How a room is opened: `keys` are its host's (the server's hashes, or one device's single operator); `sandbox`
 * unlocks every recipe (only for a new room: a saved one keeps its own).
 */
export interface RoomOptions {
  keys: RoomKeys;
  sandbox?: boolean;
}

/**
 * The slice of a WebSocket the game server uses. Bun's `ServerWebSocket<SocketData>`
 * satisfies it structurally; tests can provide a tiny in-memory fake.
 */
export interface GameSocket {
  data: SocketData;
  send(message: string | Uint8Array): unknown;
  subscribe(topic: string): unknown;
  unsubscribe(topic: string): unknown;
  close(code?: number, reason?: string): unknown;
}

/** Minimal broadcast capability rooms need from the HTTP server. */
export interface Publisher {
  publish(topic: string, data: string | Uint8Array): unknown;
}

/** Parse a client JSON message; unknown/malformed input yields null. */
export function parseClientMsg(raw: string): ClientMsg | null {
  try {
    const m: unknown = JSON.parse(raw);
    return m && typeof m === "object" && "t" in m ? (m as ClientMsg) : null;
  } catch {
    return null;
  }
}

/** A player's movement as their client sends it, kept roughly on or above the ground. */
export function moveTo(p: ServerPlayer, data: Uint8Array, height: (x: number, z: number) => number) {
  const s = decodeClientState(data);
  if (!s) return;
  const ground = height(s.x, s.z);
  if (s.y < ground - 2) s.y = ground;
  p.state = s;
}
