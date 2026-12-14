import { HEALTH, NET } from "../../shared/data/constants";
import { isLocale, type Locale } from "../../shared/i18n/locale";
import {
  type GearState,
  type Inventory,
  PlayerFlags,
  type PlayerInfo,
  type PlayerNetState,
  type SnapshotEntry,
} from "../../shared/net/protocol";
import { emptyGear } from "../../shared/net/survivalMsgs";
import type { GameSocket } from "../types";
import { CraftQueue } from "./CraftQueue";

export interface ServerPlayer {
  ws: GameSocket;
  info: PlayerInfo;
  /** Who they are: sha256 of their secret token (never the token itself; see access/OperatorRegistry). */
  ownerKey: string;
  state: PlayerNetState;
  joined: boolean;
  /** The language they read in: answers and the room's announcements reach them in it. */
  locale: Locale;
  lastMineAt: number;
  inventory: Inventory;
  queue: CraftQueue;
  /** What they wear (see GearSystem). */
  gear: GearState;
  /** Health 0..100 (see HazardSystem). */
  hp: number;
}

/** A freshly connected player standing near the world origin (named once they say hello). */
export function newPlayer(ws: GameSocket, id: number, height: (x: number, z: number) => number): ServerPlayer {
  const a = Math.random() * Math.PI * 2;
  const x = Math.cos(a) * 3;
  const z = Math.sin(a) * 3;
  const state = { x, y: height(x, z), z, yaw: 0, pitch: 0, flags: 0 };
  const info = { id, name: `Pionero ${id}`, hue: 30 };
  const fresh = {
    joined: false,
    locale: isLocale(ws.data.lang) ? ws.data.lang : ("es" as Locale),
    lastMineAt: 0,
    inventory: {},
    queue: new CraftQueue(),
    gear: emptyGear(),
    hp: HEALTH.MAX,
  };
  return { ws, info, ownerKey: `~${id}`, state, ...fresh };
}

/** Flags the server owns (from gear) and those a client may only claim while wearing it. */
const GEAR_FLAGS = PlayerFlags.Masked | PlayerFlags.Jetpack | PlayerFlags.Thrusting;

/** What everyone sees of a player's flags: their own movement, with what they wear as the server knows it. */
export function playerFlags(p: Pick<ServerPlayer, "gear" | "state">): number {
  const masked = p.gear.face ? PlayerFlags.Masked : 0;
  const jet = p.gear.back ? PlayerFlags.Jetpack | (p.state.flags & PlayerFlags.Thrusting) : 0;
  return (p.state.flags & ~GEAR_FLAGS) | masked | jet;
}

/** What everyone sees of the players in the room: their movement, and what they wear. */
export function snapshotEntries(players: Iterable<ServerPlayer>): SnapshotEntry[] {
  const out: SnapshotEntry[] = [];
  for (const p of players) if (p.joined) out.push({ id: p.info.id, ...p.state, flags: playerFlags(p) });
  return out;
}

/** Display name: letters/digits/space/_-. only, trimmed to the max length. */
export function sanitizeName(raw: unknown, fallback: string): string {
  const name = String(raw ?? "")
    .replace(/[^\p{L}\p{N} _\-.]/gu, "")
    .trim()
    .slice(0, NET.MAX_NAME_LEN);
  return name || fallback;
}

/** Suit hue in [0, 360). */
export function sanitizeHue(raw: unknown): number {
  const n = Number(raw);
  return Number.isFinite(n) ? ((n % 360) + 360) % 360 : 30;
}

/** Allocates small (u16) player ids, skipping ones in use. */
export class PlayerIds {
  private next = 1;
  alloc(inUse: (id: number) => boolean): number {
    for (;;) {
      const id = this.next;
      this.next = (this.next % 65535) + 1;
      if (!inUse(id)) return id;
    }
  }
}
