import { WORLD } from "../data/constants";
import { clamp, mulberry32, smoothstep } from "../util/math";
import { Simplex2 } from "../util/noise";
import { REGION_SIZE } from "./ids";
import type { TerrainField } from "./terrain";

/** Toxic atmosphere: where it is and how thick. Shared by client and server. */
export const TOXIC = {
  /** No gas at all within this distance of the spawn (m). */
  SAFE_RADIUS: 160,
  /** Over this the air harms a player without a respirator. */
  THRESHOLD: 0.35,
  /** The guaranteed pocket: its center this far from the spawn, and its radius (m). */
  NEAR_MIN: 240,
  NEAR_MAX: 285,
  NEAR_RADIUS: 58,
};
/** The guaranteed pocket's center keeps this far from region borders (room for a titanium deposit). */
const BORDER = 30;

/**
 * Deterministic toxicity 0..1 over the world: 0 near the spawn, then pockets of
 * gas from low-frequency noise with sharp-ish edges, plus one guaranteed pocket
 * 240–285 m out, centered on dry, even land (`anchor`), where a titanium deposit
 * always sits.
 */
export class ToxicField {
  readonly anchor: { x: number; z: number };
  private readonly n: Simplex2;

  constructor(seed: number, terrain: TerrainField) {
    this.n = new Simplex2(seed ^ 0x70c1c);
    this.anchor = pickAnchor(seed, terrain);
  }

  at(x: number, z: number): number {
    const r = Math.hypot(x, z);
    if (r <= TOXIC.SAFE_RADIUS) return 0;
    const fade = smoothstep(TOXIC.SAFE_RADIUS, TOXIC.SAFE_RADIUS + 30, r);
    const pockets = smoothstep(0.28, 0.5, this.n.fbm(x * 0.0042 + 17, z * 0.0042 - 5, 3));
    const d = Math.hypot(x - this.anchor.x, z - this.anchor.z);
    const near = 1 - smoothstep(TOXIC.NEAR_RADIUS * 0.6, TOXIC.NEAR_RADIUS, d);
    return clamp(Math.max(pockets, near) * fade, 0, 1);
  }
}

/** Is a region-local spot far enough from the region's borders? */
const inside = (v: number) => {
  const local = v - Math.floor(v / REGION_SIZE) * REGION_SIZE;
  return local > BORDER && local < REGION_SIZE - BORDER;
};

/** The guaranteed pocket's center: the first candidate on dry, even ground away from region borders. */
function pickAnchor(seed: number, terrain: TerrainField): { x: number; z: number } {
  const rand = mulberry32(seed ^ 0x7031d);
  let fallback = { x: TOXIC.NEAR_MIN, z: 0 };
  for (let i = 0; i < 400; i++) {
    const a = rand() * Math.PI * 2;
    const d = TOXIC.NEAR_MIN + rand() * (TOXIC.NEAR_MAX - TOXIC.NEAR_MIN);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (i === 0) fallback = { x, z };
    if (!inside(x) || !inside(z)) continue;
    let min = Infinity;
    let max = -Infinity;
    for (let k = 0; k < 9; k++) {
      const r = k === 0 ? 0 : 7;
      const h = terrain.baseHeight(x + Math.cos(k) * r, z + Math.sin(k) * r);
      min = Math.min(min, h);
      max = Math.max(max, h);
    }
    if (min > WORLD.SEA_LEVEL + 1.2 && max - min < 1.6) return { x, z };
  }
  return fallback;
}
