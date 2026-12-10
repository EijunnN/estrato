import type { ServerPlayer } from "./players";

/** Where a player stood when they left, and which way they faced. */
export interface SavedSpawn {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** A saved spot as it comes from SQLite or the network: four finite numbers, or nothing. */
function spawnOf(raw: unknown): SavedSpawn | null {
  if (!raw || typeof raw !== "object") return null;
  const { x, y, z, yaw } = raw as Record<string, unknown>;
  return finite(x) && finite(y) && finite(z) && finite(yaw) ? { x, y, z, yaw } : null;
}

/**
 * Where each player comes back: like inventories and gear, the last spot of a player who left is parked under
 * their operator key (by name before v20), handed back when they join again and saved with the room (v19). A player never seen before (or with a
 * broken entry) starts at the usual spawn by the origin.
 */
export class PlayerSpawns {
  readonly parked = new Map<string, SavedSpawn>();

  /** A player left: keep where they stood. */
  park(p: ServerPlayer) {
    const at = spawnOf(p.state);
    if (at) this.parked.set(p.ownerKey, at);
  }

  /** A player joined: where they left, if they ever did. */
  claim(key: string): SavedSpawn | undefined {
    const at = this.parked.get(key);
    this.parked.delete(key);
    return at;
  }

  /** Everything to save: parked spots plus where the players online stand now. */
  snapshot(online: Iterable<ServerPlayer>): Record<string, SavedSpawn> {
    const out: Record<string, SavedSpawn> = {};
    for (const [name, at] of this.parked) out[name] = { ...at };
    for (const p of online) {
      const at = spawnOf(p.state);
      if (at) out[p.ownerKey] = at;
    }
    return out;
  }

  /** Saved spots (missing before v19); entries that are not four finite numbers are dropped. */
  restore(raw: unknown) {
    if (!raw || typeof raw !== "object") return;
    for (const [name, value] of Object.entries(raw)) {
      const at = spawnOf(value);
      if (at) this.parked.set(name, at);
    }
  }
}
