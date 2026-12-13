import { LOCAL_KEYS } from "../../server/access/roomAccess";
import type { RoomSave } from "../../server/persist/roomSave";
import { Room } from "../../server/Room";
import type { GameSocket, SocketData } from "../../server/types";
import type { Dial, Link, LinkEvents } from "../net/link";

/** A room-shaped place to keep one save. */
export interface SaveSlot {
  /** The save the room starts from (null: a new room). */
  saved: RoomSave | null;
  /** Called with every save the room makes (autosave, leaving, on demand). */
  write(save: RoomSave): void;
}

/**
 * A room hosted in this page for one player: the very Room the game server runs (same systems, same saves), with
 * LOCAL_KEYS at its door and an in-memory link instead of a WebSocket. Messages cross as the same text and binary
 * frames, a microtask later, so the client cannot tell the difference and neither side shares objects with the other.
 */
export class LocalHost {
  readonly room: Room;
  private readonly topics = new Set<string>();
  private client: LinkEvents | null = null;
  private socket: GameSocket | null = null;

  constructor(
    readonly name: string,
    slot: SaveSlot,
    sandbox = false,
  ) {
    const saves = { load: () => slot.saved, save: (_: string, save: RoomSave) => slot.write(save) };
    const publish = (topic: string, data: string | Uint8Array) => {
      if (this.topics.has(topic)) this.deliver(data);
    };
    this.room = new Room(name, { publish }, saves, { keys: LOCAL_KEYS, sandbox });
  }

  /** The client's way in (NetClient takes it instead of the server's WebSocket). */
  readonly dial: Dial = (_room, _sandbox, on): Link => {
    const data: SocketData = { room: this.name, playerId: 0 };
    const socket: GameSocket = {
      data,
      send: (m) => this.deliver(m),
      subscribe: (t) => this.topics.add(t),
      unsubscribe: (t) => this.topics.delete(t),
      close: (code = 1000, reason = "") => {
        if (this.socket !== socket) return;
        this.unplug();
        queueMicrotask(() => on.close(code, reason));
      },
    };
    if (this.socket) this.room.remove(this.socket);
    this.socket = socket;
    this.client = on;
    this.room.add(socket);
    queueMicrotask(() => this.socket === socket && on.open());
    const plugged = () => this.socket === socket;
    return {
      get open() {
        return plugged();
      },
      send: (frame) => {
        // The client reuses its movement buffer: copy what it holds now.
        const m = typeof frame === "string" ? frame : new Uint8Array(frame.slice(0));
        queueMicrotask(() => {
          if (this.socket !== socket) return;
          if (typeof m === "string") this.room.onText(socket, m);
          else this.room.onBinary(socket, m);
        });
      },
      close: () => {
        if (this.socket !== socket) return;
        this.room.remove(socket);
        this.unplug();
      },
    };
  };

  /** Save now (the slot gets it before this returns). */
  save() {
    this.room.save();
  }

  /** The player is gone for good: park their things, save and stop the simulation. */
  close() {
    if (this.socket) this.room.remove(this.socket);
    this.unplug();
    this.room.save();
    this.room.dispose();
  }

  private unplug() {
    this.socket = null;
    this.client = null;
    this.topics.clear();
  }

  private deliver(data: string | Uint8Array) {
    const to = this.client;
    const frame = typeof data === "string" ? data : new Uint8Array(data).buffer;
    queueMicrotask(() => this.client === to && to?.message(frame));
  }
}
