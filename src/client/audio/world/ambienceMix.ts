import { WORLD } from "../../../shared/data/constants";
import type { BiomeWeights } from "../../../shared/world/worldgen";

/** Levels and tones of the planet's ambience at one spot (see Ambience). */
export interface AmbienceMix {
  /** Breeze: level, the band it sits in (Hz) and how narrow (Q); `gust` how much it swells. */
  wind: number;
  windFreq: number;
  windQ: number;
  gust: number;
  /** Shore wash near water. */
  surf: number;
  /** A low rumble (the toxic moor's air, and a little at night) and its pitch. */
  rumble: number;
  rumbleFreq: number;
  /** A soft, low two-note pad that only plays at night. */
  pad: number;
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));

/**
 * The ambience for biome weights, nearby water (0..1), night (0..1) and height: a soft breeze in the meadow, drier
 * and more open in the desert and the tundra, a dense low rumble over the toxic moor; the wash of the shore by water;
 * and at night everything calmer and lower, with a quiet pad. Quiet throughout: it sits under the factory.
 */
export function ambienceMix(w: BiomeWeights, water: number, night: number, y: number): AmbienceMix {
  const [meadow, arid, tundra, toxic] = w;
  const high = clamp((y - 10) / 30); // more wind on the heights
  const calm = 1 - 0.3 * night;
  return {
    wind: (0.05 * meadow + 0.085 * arid + 0.1 * tundra + 0.035 * toxic) * (1 + 0.6 * high) * calm,
    windFreq: (520 * meadow + 900 * arid + 1250 * tundra + 260 * toxic) * (1 - 0.35 * night),
    windQ: 0.6 * meadow + 0.9 * arid + 1.1 * tundra + 0.5 * toxic,
    gust: 0.3 + 0.35 * (arid + tundra) * (1 - 0.4 * night),
    surf: 0.09 * clamp(water),
    rumble: 0.1 * toxic + 0.025 * night,
    rumbleFreq: 38 + 10 * toxic - 4 * night,
    pad: 0.016 * clamp(night) * (1 - toxic),
  };
}

const RINGS = [8, 20];
const SPOKES = 8;

/** How much water is around (x, z) (0..1, from 16 ground samples), heard only near the sea's height. */
export function waterNear(height: (x: number, z: number) => number, p: { x: number; y: number; z: number }): number {
  let wet = 0;
  for (const r of RINGS)
    for (let i = 0; i < SPOKES; i++) {
      const a = (i / SPOKES) * Math.PI * 2;
      if (height(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r) < WORLD.SEA_LEVEL) wet++;
    }
  const low = clamp(1 - (p.y - WORLD.SEA_LEVEL - 3) / 12);
  return (wet / (RINGS.length * SPOKES)) * low;
}
