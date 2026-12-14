import { isLocale, withLocale } from "../shared/i18n/locale";
import { t } from "../shared/i18n/t";
import { sanitizeRoom } from "../shared/util/math";
import { SERVER_KEYS } from "./access/serverKeys";
import type { RoomStore } from "./persist/RoomStore";
import { Room } from "./Room";
import type { GameSocket, Publisher } from "./types";

/** Open rooms by name; each loads its saved state when created and saves it when it closes. */
export class RoomManager {
  private rooms = new Map<string, Room>();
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

  /** Open rooms for the public list: private ones are left out (only who knows their name can find them). */
  stats() {
    return [...this.rooms.values()].filter((r) => !r.gate.isPrivate).map((r) => ({ room: r.name, players: r.size }));
  }
}
