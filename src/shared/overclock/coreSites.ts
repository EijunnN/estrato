import { WORLD } from "../data/constants";
import { LruCache } from "../util/lruCache";
import { mulberry32, smoothstep } from "../util/math";
import type { BiomeWeights } from "../world/biomes/biomeField";
import { decodeKey, REGION_SIZE, vegChunkKey } from "../world/ids";
import type { WorldGen } from "../world/worldgen";

/** Where Stratic Cores float. */
export const CORES = {
  /** Never closer to the spawn than this (m). */
  MIN_RADIUS: 130,
  /** The guaranteed ones lie between these distances (m). */
  RING_MIN: 160,
  RING_MAX: 400,
  RING_COUNT: 5,
  /** Height of the crystal over the ground (m). */
  HOVER: 1.5,
  /** Players pick one up from this far (m). */
  REACH: 3.5,
  /** Share of regions with a core of their own (on their best spot). */
  REGION_SHARE: 0.45,
};

export interface CoreSite {
  id: number;
  x: number;
  /** The crystal's center. */
  y: number;
  z: number;
}

const hash = (seed: number, a: number, b: number) => {
  let h = seed ^ 0xc0e5 ^ Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  return (Math.imul(h ^ (h >>> 15), 0x846ca68b) ^ (h >>> 16)) >>> 0;
};

/**
 * Stratic Cores, deterministic from the seed (server and client agree; collected ones are a ledger on the server):
 * a few guaranteed between RING_MIN and RING_MAX, then about one region in two has one on its most extreme spot —
 * a rocky peak, the edge of the badlands or the tundra, toxic land, or near the uranium. Never near the spawn, in
 * water or on a deposit.
 */
export class CoreSites {
  readonly ring: CoreSite[];
  private readonly regions = new LruCache<CoreSite[]>(512);
  private readonly w: BiomeWeights = [1, 0, 0, 0];

  constructor(private readonly world: WorldGen) {
    const rand = mulberry32(hash(world.seed, 7, 11));
    this.ring = [];
    for (let i = 0; i < CORES.RING_COUNT; i++)
      for (let turn = 0; turn < 6 && this.ring.length === i; turn++) {
        // On water or a deposit? Try a little further round the ring.
        const a = ((i + 0.2 + rand() * 0.6 + turn * 0.13) / CORES.RING_COUNT) * Math.PI * 2;
        const d = CORES.RING_MIN + 20 + rand() * (CORES.RING_MAX - CORES.RING_MIN - 40);
        const spot = this.best(rand, Math.cos(a) * d, Math.sin(a) * d, 26, 24, CORES.RING_MIN, CORES.RING_MAX);
        if (spot) this.ring.push({ id: i + 1, x: spot.x, y: spot.y, z: spot.z });
      }
  }

  /** Every core within `radius` of (x, z), collected or not. */
  near(x: number, z: number, radius: number): CoreSite[] {
    const out: CoreSite[] = [];
    const add = (c: CoreSite) => {
      if (Math.hypot(c.x - x, c.z - z) <= radius) out.push(c);
    };
    for (const c of this.ring) add(c);
    for (let rx = Math.floor((x - radius) / REGION_SIZE); rx <= Math.floor((x + radius) / REGION_SIZE); rx++)
      for (let rz = Math.floor((z - radius) / REGION_SIZE); rz <= Math.floor((z + radius) / REGION_SIZE); rz++)
        for (const c of this.region(rx, rz)) add(c);
    return out;
  }

  site(id: number): CoreSite | undefined {
    if (id <= CORES.RING_COUNT) return this.ring.find((c) => c.id === id);
    const [rx, rz] = decodeKey(Math.floor((id - 1e6) / 4));
    return this.region(rx, rz).find((c) => c.id === id);
  }

  private region(rx: number, rz: number): CoreSite[] {
    return this.regions.get(vegChunkKey(rx, rz), () => {
      const rand = mulberry32(hash(this.world.seed, rx, rz));
      if (rand() > CORES.REGION_SHARE) return [];
      const cx = (rx + 0.5) * REGION_SIZE;
      const cz = (rz + 0.5) * REGION_SIZE;
      const spot = this.best(rand, cx, cz, REGION_SIZE * 0.42, 12, CORES.MIN_RADIUS, Number.POSITIVE_INFINITY);
      return spot && spot.score > 0.5 ? [{ id: 1e6 + vegChunkKey(rx, rz) * 4, x: spot.x, y: spot.y, z: spot.z }] : [];
    });
  }

  /** The most extreme of `tries` spots around (x, z), within the given distances of the spawn. */
  private best(rand: () => number, x: number, z: number, spread: number, tries: number, min: number, max: number) {
    let best: { x: number; y: number; z: number; score: number } | null = null;
    for (let i = 0; i < tries; i++) {
      const px = x + (rand() * 2 - 1) * spread;
      const pz = z + (rand() * 2 - 1) * spread;
      const jitter = rand() * 0.15;
      const r = Math.hypot(px, pz);
      if (r < min || r > max) continue;
      const h = this.world.height(px, pz);
      if (h < WORLD.SEA_LEVEL + 0.6 || this.world.nearDeposit(px, pz, 3)) continue;
      const score = this.extreme(px, pz, h) + jitter;
      if (!best || score > best.score) best = { x: px, y: h + CORES.HOVER, z: pz, score };
    }
    return best;
  }

  /** 0..1: how extreme a spot is (peaks, biome edges, toxic land, near the uranium). */
  private extreme(x: number, z: number, h: number): number {
    const world = this.world;
    const around =
      [0, 1, 2, 3].reduce((s, k) => s + world.height(x + Math.cos(k * 1.57) * 12, z + Math.sin(k * 1.57) * 12), 0) / 4;
    const peak = smoothstep(4, 16, h) * (h - around > 1 ? 1 : 0.6);
    const w = world.biomeWeights(x, z, this.w);
    const edge = Math.max(1 - Math.abs(w[1] - 0.5) * 2, 1 - Math.abs(w[2] - 0.5) * 2) * 0.9;
    const toxic = smoothstep(0.2, 0.6, w[3]) * 0.85;
    const uranium = 1 - smoothstep(30, 90, Math.hypot(x - world.uranium.x, z - world.uranium.z));
    return Math.max(peak, edge, toxic, uranium);
  }
}
