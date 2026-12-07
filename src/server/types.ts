import type { ServerWebSocket } from "bun";

export interface SocketData {
  room: string;
  playerId: number;
}

export type GameSocket = ServerWebSocket<SocketData>;

/** Minimal broadcast capability rooms need from the HTTP server. */
export interface Publisher {
  publish(topic: string, data: string | Uint8Array): unknown;
}
