import { NET } from "../../shared/data/constants";
import type { Inventory, PlayerInfo, PlayerNetState } from "../../shared/net/protocol";
import type { GameSocket } from "../types";
import type { CraftQueue } from "./CraftQueue";

export interface ServerPlayer {
  ws: GameSocket;
  info: PlayerInfo;
  state: PlayerNetState;
  joined: boolean;
  lastMineAt: number;
  inventory: Inventory;
  queue: CraftQueue;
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
