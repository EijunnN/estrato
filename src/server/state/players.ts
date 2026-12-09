import { HEALTH, NET } from "../../shared/data/constants";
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
  state: PlayerNetState;
  joined: boolean;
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
    lastMineAt: 0,
    inventory: {},
    queue: new CraftQueue(),
    gear: emptyGear(),
    hp: HEALTH.MAX,
  };
  return { ws, info, state, ...fresh };
}

/** What everyone sees of the players in the room: their movement, and whether they wear a respirator. */
export function snapshotEntries(players: Iterable<ServerPlayer>): SnapshotEntry[] {
  const out: SnapshotEntry[] = [];
  for (const p of players) {
    const masked = p.gear.face ? PlayerFlags.Masked : 0;
    if (p.joined) out.push({ id: p.info.id, ...p.state, flags: p.state.flags | masked });
  }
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
