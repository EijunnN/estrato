import type { ResourceNodeSpawn } from "../../../shared/world/deposits";

/** Walking within this distance of a deposit puts it on the map (m). */
export const DISCOVER_RADIUS = 70;

/** Where the discovered ids are kept between visits (localStorage in the game). */
export interface DiscoveryStore {
  load(): number[];
  save(ids: number[]): void;
}

interface DepositSource {
  depositsNear(x: number, z: number, radius: number): ResourceNodeSpawn[];
}

/**
 * Deposits the player knows about: those they walked near or swept with the
 * scanner (V). Exploring reveals the map; each id counts once.
 */
export class Discovery {
  private readonly ids = new Set<number>();

  constructor(private readonly store: DiscoveryStore | null = null) {
    for (const id of store?.load() ?? []) if (Number.isInteger(id)) this.ids.add(id);
  }

  get size() {
    return this.ids.size;
  }

  has(id: number) {
    return this.ids.has(id);
  }

  /** Deposits within reach of (x, z); returns how many were new. */
  near(world: DepositSource, x: number, z: number): number {
    const close = world
      .depositsNear(x, z, DISCOVER_RADIUS)
      .filter((d) => Math.hypot(d.x - x, d.z - z) <= DISCOVER_RADIUS);
    return this.reveal(close.map((d) => d.id));
  }

  /** Mark deposits as known (e.g. the scanner's hits); returns how many were new. */
  reveal(ids: Iterable<number>): number {
    let added = 0;
    for (const id of ids) {
      if (this.ids.has(id)) continue;
      this.ids.add(id);
      added++;
    }
    if (added) this.store?.save([...this.ids]);
    return added;
  }
}

/** Discovered deposits saved per room and world in localStorage (quietly does nothing where unavailable). */
export function localDiscoveryStore(room: string, seed: number): DiscoveryStore {
  const key = `estrato.map.${room}.${seed}`;
  return {
    load() {
      try {
        const v: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
        return Array.isArray(v) ? v.filter((n): n is number => typeof n === "number") : [];
      } catch {
        return [];
      }
    },
    save(ids) {
      try {
        localStorage.setItem(key, JSON.stringify(ids));
      } catch {}
    },
  };
}
