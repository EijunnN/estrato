import { isLocale, withLocale } from "../shared/i18n/locale";
import { t } from "../shared/i18n/t";
import { sanitizeRoom } from "../shared/util/math";
import { SERVER_KEYS } from "./access/serverKeys";
import type { RoomStore } from "./persist/RoomStore";
import { Room } from "./Room";
import type { GameSocket, Publisher } from "./types";

/** WebSocket close code "Service Restart": the server is being replaced by a new version, the client comes back. */
export const RESTART = 1012;
/** Which run of the server this is: new on every start, so a client can tell the new process from the old one. */
const newBoot = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Open rooms by name; each loads its saved state when created and saves it when it closes. */
export class RoomManager {
  private rooms = new Map<string, Room>();
  private sockets = new Set<GameSocket>();
  readonly boot = newBoot();
  /** True once a deploy is replacing this process: no new connections, and it answers 503 to who asks if it is up. */
  stopping = false;
  private publisher: Publisher | null = null;

  constructor(private readonly store: RoomStore | null = null) {}

  attach(pub: Publisher) {
    this.publisher = pub;
  }

  static sanitizeRoom(name: string | null): string {
    return sanitizeRoom(name);
  }

  open(ws: GameSocket) {
    if (!this.publisher) throw new Error("RoomManager not attached to a server");
    this.sockets.add(ws);
    ws.send(JSON.stringify({ t: "server", boot: this.boot }));
    let room = this.rooms.get(ws.data.room);
    if (!room) {
      room = new Room(ws.data.room, this.publisher, this.store, {
        keys: SERVER_KEYS,
        sandbox: ws.data.sandbox === true,
      });
      this.rooms.set(ws.data.room, room);
      console.log(`[room] created "${room.name}" seed=${room.seed}${ws.data.sandbox ? " (sandbox)" : ""}`);
    }
    if (!room.add(ws)) {
      const message = withLocale(isLocale(ws.data.lang) ? ws.data.lang : "es", () => t("room.full"));
      ws.send(JSON.stringify({ t: "error", message }));
      ws.close(4001, "room full");
    }
  }

  message(ws: GameSocket, msg: string | Uint8Array) {
    const room = this.rooms.get(ws.data.room);
    if (!room) return;
    if (typeof msg === "string") room.onText(ws, msg);
    else room.onBinary(ws, msg);
  }

  close(ws: GameSocket) {
    this.sockets.delete(ws);
    const room = this.rooms.get(ws.data.room);
    if (!room) return;
    room.remove(ws);
    if (room.size === 0) {
      room.save();
      room.dispose();
      this.rooms.delete(room.name);
      console.log(`[room] closed "${room.name}"`);
    }
  }

  /** Save every open room and stop them (server shutting down or reloading). */
  shutdown() {
    for (const room of this.rooms.values()) {
      room.save();
      room.dispose();
    }
    this.rooms.clear();
  }

  /** Tell everyone connected, each in their language, that a new version is coming (`soon`) or going in (`now`). */
  notify(stage: "soon" | "now", secs = 0) {
    for (const ws of this.sockets) {
      const key = stage === "soon" ? "room.deploySoon" : "room.deployNow";
      const message = withLocale(isLocale(ws.data.lang) ? ws.data.lang : "es", () => t(key, { secs }));
      ws.send(JSON.stringify({ t: "deploy", stage, ...(stage === "soon" ? { secs } : {}), message }));
    }
  }

  /**
   * A deploy is replacing this process (SIGTERM): save every room first, stop taking connections, tell every player
   * in their language and close their sockets as a restart, so their game waits for the new server and reloads.
   */
  restart() {
    this.stopping = true;
    this.shutdown();
    this.notify("now");
    for (const ws of [...this.sockets]) ws.close(RESTART, "update");
    this.sockets.clear();
  }

  /** Open rooms for the public list: private ones are left out (only who knows their name can find them). */
  stats() {
    return [...this.rooms.values()].filter((r) => !r.gate.isPrivate).map((r) => ({ room: r.name, players: r.size }));
  }
}
