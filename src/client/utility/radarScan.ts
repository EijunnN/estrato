import type { MachineState } from "../../shared/net/protocol";
import { type RadarReveal, radarReveal } from "../../shared/utility/radar";
import type { WorldGen } from "../../shared/world/worldgen";

const NONE: RadarReveal = { deposits: [], cores: [] };

/**
 * What the working radar towers reveal, for the map, the towers' displays and their E pages: worked out again only
 * when the set of radars or the collected cores change (the world is deterministic, so nothing else can).
 */
class RadarScan {
  private world: WorldGen | null = null;
  private taken: () => ReadonlySet<number> = () => new Set();
  private readonly cache = new Map<string, RadarReveal>();

  /** The session's world and its collected cores (Session.ts). */
  bind(world: WorldGen, taken: () => ReadonlySet<number>) {
    this.world = world;
    this.taken = taken;
    this.cache.clear();
  }

  /** What these radars reveal together. */
  of(radars: Array<Pick<MachineState, "id" | "x" | "z">>): RadarReveal {
    if (!this.world || !radars.length) return NONE;
    const taken = this.taken();
    const key = `${radars.map((r) => `${r.id}@${Math.round(r.x)},${Math.round(r.z)}`).join(";")}|${taken.size}`;
    let hit = this.cache.get(key);
    if (!hit) {
      if (this.cache.size > 32) this.cache.clear();
      hit = radarReveal(this.world, radars, taken);
      this.cache.set(key, hit);
    }
    return hit;
  }
}

export const radarScan = new RadarScan();
