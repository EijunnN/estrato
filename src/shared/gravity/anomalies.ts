import { WORLD } from "../data/constants";
import { LruCache } from "../util/lruCache";
import { mulberry32 } from "../util/math";

/** Gravity anomalies: where they lie, how light they make a player, and what their orbiting crystals give. */
export const ANOMALY = {
  /** One candidate per cell this wide (m), kept in SHARE of them; none closer to the spawn than MIN_RADIUS. */
  CELL: 560,
  SHARE: 0.55,
  MIN_RADIUS: 240,
  /** The one every world has: this far from the spawn (m). */
  FIRST: 320,
  GRAVITY: 0.3,
  CRYSTALS: 4,
  /** Gravitonic crystals a fragment gives. */
  YIELD: 3,
  /** A fragment is picked from this far (m), and the server allows this slack around the site. */
  REACH: 5,
  /** Crystal ids start here, past every Stratic Core's (they share the ledger of collected cores). */
  BASE: 8_000_000_000,
} as const;

/** A boulder hanging in the air, relative to the site's centre on the ground. */
export interface Boulder {
  x: number;
  y: number;
  z: number;
  size: number;
  spin: number;
}
export interface AnomalySite {
  id: number;
  x: number;
  /** Ground under its centre. */
  y: number;
  z: number;
  radius: number;
  /** The first is the small island at its heart. */
  rocks: Boulder[];
  /** Ids of its orbiting fragments. */
  crystals: number[];
}
interface Land {
  seed: number;
  height(x: number, z: number): number;
}
const hash = (seed: number, a: number, b: number) => {
  let h = seed ^ 0x6a7a ^ Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  return (Math.imul(h ^ (h >>> 15), 0x846ca68b) ^ (h >>> 16)) >>> 0;
};
const SPAN = 4096; // cells each way an id can name
export const isAnomalyCrystal = (id: number) => id >= ANOMALY.BASE;
/** Where a fragment is at `time` (s): a slow orbit around the island, each on its own ring. */
export function crystalAt(s: AnomalySite, k: number, time: number) {
  const a = time * (0.22 + 0.05 * k) + (k * Math.PI * 2) / ANOMALY.CRYSTALS + (s.id % 7);
  const r = s.radius * (0.3 + 0.1 * (k % 2));
  return { x: s.x + Math.cos(a) * r, y: s.y + 2.2 + (k % 3) * 0.9 + Math.sin(a * 2) * 0.5, z: s.z + Math.sin(a) * r };
}

/**
 * Gravity anomalies, deterministic from the seed and read from the terrain as it is (nothing is carved): one a short
 * trip from the spawn, then about one cell in two holds another, always on dry land. Each is a zone of low gravity
 * with a small island and boulders hanging over it and a few gravitonic fragments in orbit, collected once per room.
 */
export class Anomalies {
  private readonly cells = new LruCache<AnomalySite[]>(256);
  readonly first: AnomalySite | null;

  constructor(private readonly world: Land) {
    const rand = mulberry32(hash(world.seed, 3, 17));
    let first: AnomalySite | null = null;
    for (let turn = 0; turn < 16 && !first; turn++) {
      const a = (rand() + turn / 16) * Math.PI * 2;
      first = this.make(0, Math.cos(a) * ANOMALY.FIRST, Math.sin(a) * ANOMALY.FIRST, rand);
    }
    this.first = first;
  }

  near(x: number, z: number, radius: number): AnomalySite[] {
    const out: AnomalySite[] = [];
    const C = ANOMALY.CELL;
    const f = this.first;
    if (f && Math.hypot(f.x - x, f.z - z) <= radius) out.push(f);
    for (let cx = Math.floor((x - radius) / C); cx <= Math.floor((x + radius) / C); cx++)
      for (let cz = Math.floor((z - radius) / C); cz <= Math.floor((z + radius) / C); cz++)
        for (const s of this.cell(cx, cz)) if (Math.hypot(s.x - x, s.z - z) <= radius) out.push(s);
    return out;
  }

  /** The anomaly whose zone covers (x, z), if any. */
  at(x: number, z: number): AnomalySite | undefined {
    return this.near(x, z, 60).find((s) => Math.hypot(s.x - x, s.z - z) <= s.radius);
  }

  /** Gravity (1: normal) an anomaly leaves at a point. */
  gravity(x: number, z: number) {
    return this.at(x, z) ? ANOMALY.GRAVITY : 1;
  }

  /** The site a crystal id belongs to. */
  siteOf(crystal: number): AnomalySite | undefined {
    const n = Math.floor((crystal - ANOMALY.BASE) / 8);
    if (n === 0) return this.first ?? undefined;
    const cx = Math.floor((n - 1) / SPAN) - SPAN / 2;
    const cz = ((n - 1) % SPAN) - SPAN / 2;
    return this.cell(cx, cz).find((s) => s.crystals.includes(crystal));
  }

  private cell(cx: number, cz: number): AnomalySite[] {
    if (Math.abs(cx) >= SPAN / 2 || Math.abs(cz) >= SPAN / 2) return [];
    const n = (cx + SPAN / 2) * SPAN + (cz + SPAN / 2) + 1;
    return this.cells.get(n, () => {
      const rand = mulberry32(hash(this.world.seed, cx, cz));
      if (rand() > ANOMALY.SHARE) return [];
      const C = ANOMALY.CELL;
      for (let turn = 0; turn < 5; turn++) {
        const x = (cx + 0.15 + rand() * 0.7) * C;
        const z = (cz + 0.15 + rand() * 0.7) * C;
        if (Math.hypot(x, z) < ANOMALY.MIN_RADIUS) continue;
        const f = this.first;
        if (f && Math.hypot(f.x - x, f.z - z) < 120) continue;
        const site = this.make(n, x, z, rand);
        if (site) return [site];
      }
      return [];
    });
  }

  /** A site at (x, z) if it is dry land there and around. */
  private make(n: number, x: number, z: number, rand: () => number): AnomalySite | null {
    const y = this.world.height(x, z);
    const dry = (px: number, pz: number) => this.world.height(px, pz) > WORLD.SEA_LEVEL + 0.5;
    if (!dry(x, z) || ![0, 1, 2, 3].every((k) => dry(x + Math.cos(k * 1.57) * 14, z + Math.sin(k * 1.57) * 14)))
      return null;
    const radius = 26 + Math.floor(rand() * 16);
    const rocks: Boulder[] = [{ x: 0, y: 9 + rand() * 4, z: 0, size: 3.2 + rand() * 1.2, spin: 0.02 }];
    const count = 9 + Math.floor(rand() * 6);
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const d = (0.2 + rand() * 0.75) * radius;
      const far = d / radius;
      rocks.push({
        x: Math.cos(a) * d,
        y: 3 + rand() * 13 * (1.1 - far),
        z: Math.sin(a) * d,
        size: 0.35 + rand() * 1.1 * (1.2 - far),
        spin: (rand() - 0.5) * 0.5,
      });
    }
    const base = ANOMALY.BASE + n * 8;
    return { id: n, x, y, z, radius, rocks, crystals: Array.from({ length: ANOMALY.CRYSTALS }, (_, k) => base + k) };
  }
}
