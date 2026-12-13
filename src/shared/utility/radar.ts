import type { AnomalySite } from "../gravity/anomalies";
import type { CoreSite } from "../overclock/coreSites";
import type { ResourceNodeSpawn } from "../world/deposits";
import type { WorldGen } from "../world/worldgen";
import { UTILITY } from "./catalog";

/** What working radar towers show on the tactical map: every deposit and uncollected Stratic Core in their reach. */
export interface RadarReveal {
  deposits: ResourceNodeSpawn[];
  cores: CoreSite[];
  /** Gravity anomalies in reach (they stay where they are, harvested or not). */
  anomalies?: AnomalySite[];
}

/** A radar tower as the reveal sees it. */
export interface RadarSpot {
  x: number;
  z: number;
}

/**
 * Deposits (titanium and uranium too) and the Stratic Cores still uncollected (not in `taken`) within
 * UTILITY.RADAR_RADIUS of any of the radars, each once. Deterministic from the seed: the server and every client agree.
 */
export function radarReveal(world: WorldGen, radars: Iterable<RadarSpot>, taken: ReadonlySet<number>): RadarReveal {
  const R = UTILITY.RADAR_RADIUS;
  const deposits = new Map<number, ResourceNodeSpawn>();
  const cores = new Map<number, CoreSite>();
  for (const r of radars) {
    for (const d of world.depositsNear(r.x, r.z, R)) deposits.set(d.id, d);
    for (const c of world.cores.near(r.x, r.z, R)) if (!taken.has(c.id)) cores.set(c.id, c);
  }
  const anomalies = new Map<number, AnomalySite>();
  for (const r of radars) for (const a of world.anomalies.near(r.x, r.z, R)) anomalies.set(a.id, a);
  const found = { deposits: [...deposits.values()], cores: [...cores.values()] };
  return anomalies.size ? { ...found, anomalies: [...anomalies.values()] } : found;
}

/** The radar towers of a list of machines that are working (powered and not on standby). */
export const workingRadars = <T extends { type: string; working: boolean }>(machines: Iterable<T>): T[] =>
  [...machines].filter((m) => m.type === "radar_tower" && m.working);
