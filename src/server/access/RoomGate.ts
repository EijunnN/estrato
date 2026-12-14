import { withLocale } from "../../shared/i18n/locale";
import { t } from "../../shared/i18n/t";
import type { ClientMsg, ServerMsg } from "../../shared/net/protocol";
import type { RoomParts, RoomSave } from "../persist/roomSave";
import type { SavedSpawn } from "../state/PlayerSpawns";
import { type ServerPlayer, sanitizeHue, sanitizeName } from "../state/players";
import type { GameSocket } from "../types";
import { OperatorRegistry } from "./OperatorRegistry";
import { accessOf, OPEN, type RoomAccess, type RoomKeys } from "./roomAccess";

/** What a client says when it joins (the hello message's access fields). */
export interface HelloAccess {
  token?: unknown;
  pass?: unknown;
  private?: unknown;
}

/** Why a hello is turned away (read in the language of whoever knocks), with the close code the client gets. */
export const REFUSED = {
  pass: {
    code: 4003,
    get message() {
      return t("room.badPass");
    },
  },
  name: {
    code: 4004,
    get message() {
      return t("room.nameTaken");
    },
  },
} as const;

/** Close code for a socket replaced by a newer one of the same operator (they reconnected or opened another tab). */
export const REPLACED = 4005;

/** What letting a player in needs from the room. */
export interface Lobby {
  players: Iterable<ServerPlayer>;
  remove(ws: GameSocket): void;
  send(p: ServerPlayer, m: ServerMsg): void;
}

export type Admission = { ok: true; key: string } | { ok: false; code: number; message: string };

/**
 * The door of a room: its access (public or private, optional password) and who owns which name. The access is set
 * once, by the first player of a brand-new room (neither saved nor joined before), and never changes after; a room
 * saved before v20 is public with no password.
 */
export class RoomGate {
  readonly operators = new OperatorRegistry();
  private access: RoomAccess | null = null;

  constructor(private readonly keys: RoomKeys) {}

  get isPrivate() {
    return this.access?.private === true;
  }

  /** What a joined player may know about the room's access (the password stays secret). */
  view() {
    return { private: this.isPrivate, locked: !!this.access?.hash };
  }

  /** May this hello join as `name`? A new room takes the access it asks for first. */
  admit(name: string, hello: HelloAccess): Admission {
    this.access ??= this.keys.makeAccess(hello.private, hello.pass);
    if (!this.keys.passOk(this.access, hello.pass)) return { ok: false, ...REFUSED.pass };
    const key = this.keys.ownerKey(hello.token);
    if (!this.operators.mayUse(key, name)) return { ok: false, ...REFUSED.name };
    return { ok: true, key };
  }

  /**
   * A hello: turn it away (told why, socket closed: returns false) or let the player in under their name and key,
   * closing any older socket of the same operator first (a quick reconnect must not lock them out), and hand back
   * what they carried and wore; returns where they left (undefined: a new player, by the origin).
   */
  letIn(p: ServerPlayer, hello: Extract<ClientMsg, { t: "hello" }>, kept: RoomParts, room: Lobby) {
    const name = sanitizeName(hello.name, p.info.name);
    const door = this.admit(name, hello);
    if (!door.ok) {
      room.send(p, { t: "error", message: door.message });
      p.ws.close(door.code, door.message);
      return false;
    }
    for (const old of [...room.players].filter((o) => o.joined && o.ownerKey === door.key)) {
      room.remove(old.ws);
      old.ws.close(
        REPLACED,
        withLocale(old.locale, () => t("room.replaced")),
      );
    }
    p.info = { id: p.info.id, name, hue: sanitizeHue(hello.hue) };
    p.ownerKey = door.key;
    this.operators.enter(door.key, name, [kept.inventories.parked, kept.gear.parked, kept.spawns.parked]);
    p.inventory = kept.inventories.claim(door.key);
    p.gear = kept.gear.claim(door.key);
    const spawn: SavedSpawn | undefined = kept.spawns.claim(door.key);
    if (spawn) p.state = { ...p.state, ...spawn };
    return spawn;
  }

  save(): Pick<RoomSave, "access" | "operators"> {
    return { ...(this.access ? { access: { ...this.access } } : {}), operators: this.operators.save() };
  }

  /** A saved room keeps its access (before v20: public, open); a v20 save nobody ever joined is still new. */
  load(s: Pick<RoomSave, "v" | "access" | "operators">) {
    this.access = accessOf(s.access) ?? (s.v < 20 ? { ...OPEN } : null);
    this.operators.load(s.operators);
  }
}
