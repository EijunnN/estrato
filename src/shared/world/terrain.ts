import { WORLD } from "../data/constants";
import { smoothstep } from "../util/math";
import { Simplex2 } from "../util/noise";

/**
 * A circular area leveled to a fixed height (resource deposits, later: build pads).
 * Fully level inside `inner`, smoothly blended back to natural terrain at `outer`.
 */
export interface FlatZone {
  x: number;
  z: number;
  y: number;
  inner: number;
  outer: number;
}

/** Apply one flat zone to a natural height. Returns NaN when outside its influence. */
export function applyFlat(f: FlatZone, x: number, z: number, h: number): number {
  const dx = x - f.x,
    dz = z - f.z;
  if (Math.abs(dx) > f.outer || Math.abs(dz) > f.outer) return NaN;
  const d = Math.hypot(dx, dz);
  if (d >= f.outer) return NaN;
  if (d <= f.inner) return f.y; // the pad itself is always exactly level
  return h + (f.y - h) * (1 - smoothstep(f.inner, f.outer, d));
}

/**
 * Natural, infinite heightfield: a pure function of (seed, x, z).
 * Large-scale "continental" noise varies the character of the land (plains,
 * hills, mountain ranges) so exploring far keeps producing new scenery.
 * Leveled zones (deposits) are layered on top by `WorldGen`.
 */
export class TerrainField {
  private base: Simplex2;
  private detail: Simplex2;
  private warp: Simplex2;
  private continent: Simplex2;

  constructor(readonly seed: number) {
    this.base = new Simplex2(seed);
    this.detail = new Simplex2(seed ^ 0x9e3779b9);
    this.warp = new Simplex2(seed ^ 0x85ebca6b);
    this.continent = new Simplex2(seed ^ 0xc2b2ae35);
  }

  /** Natural terrain height (no leveled zones). */
  baseHeight(x: number, z: number): number {
    // Domain warp to avoid grid-looking features.
    const wx = x + this.warp.noise(x * 0.004, z * 0.004) * 40;
    const wz = z + this.warp.noise(x * 0.004 + 31.7, z * 0.004 - 12.3) * 40;

    // Continental character: 0 = calm plains, 1 = rugged highlands.
    const rugged = smoothstep(-0.35, 0.55, this.continent.fbm(x * 0.0007, z * 0.0007, 2));

    const rolling = this.base.fbm(wx * 0.006, wz * 0.006, 4) * (6 + 6 * rugged);
    const ridges = this.base.ridged(wx * 0.0045 + 100, wz * 0.0045 - 50, 5);
    const mountainMask =
      smoothstep(0.05, 0.45, this.base.noise(wx * 0.0022 - 7, wz * 0.0022 + 3)) * (0.35 + 0.65 * rugged);
    const mountains = ridges * 48 * mountainMask;
    const micro = this.detail.fbm(x * 0.06, z * 0.06, 3) * 0.45;

    let h = rolling + mountains + micro;

    // Lakes: shallow basins carved below sea level (never on mountains).
    const lakeN = this.detail.noise(wx * 0.0032 + 50, wz * 0.0032 - 20);
    const lake = smoothstep(0.38, 0.62, lakeN) * (1 - mountainMask);
    h = h - lake * (h - WORLD.SEA_LEVEL + 2.6);

    // Gentle meadow around the world spawn point.
    const r = Math.hypot(x, z);
    if (r < 70) {
      const spawnFlat = smoothstep(18, 70, r);
      h = h * spawnFlat + (1 - spawnFlat) * (1.2 + micro * 0.5);
    }
    return h;
  }
}
