import type { ClientMsg } from "../shared/net/protocol";

export interface SocketData {
  room: string;
  playerId: number;
  /** Asked for a sandbox room (`/ws?room=…&sandbox=1`). */
  sandbox?: boolean;
}

/** How a room is opened: `sandbox` unlocks every recipe (only for a new room: a saved one keeps its own). */
export interface RoomOptions {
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
