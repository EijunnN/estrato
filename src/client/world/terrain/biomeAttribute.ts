import * as THREE from "three";
import type { BiomeWeights } from "../../../shared/world/worldgen";

/** Biome weights are sampled on this coarse grid per chunk side (they change over tens of meters) and blended. */
const CELLS = 12;

export type BiomeSampler = (x: number, z: number, out: BiomeWeights) => BiomeWeights;

/**
 * The `aBiome` attribute of a terrain chunk: meadow, arid, tundra and toxic weights per vertex (the skirt copies its
 * edge). Sampled on a world-aligned grid, so two chunks agree exactly along the edge they share: no seams.
 */
export function biomeAttribute(
  pos: Float32Array,
  grid: number,
  ring: number[],
  x0: number,
  z0: number,
  size: number,
  sample: BiomeSampler,
): THREE.BufferAttribute {
  const n = CELLS + 1;
  const step = size / CELLS;
  const coarse = new Float32Array(n * n * 4);
  const w: BiomeWeights = [1, 0, 0, 0];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) coarse.set(sample(x0 + i * step, z0 + j * step, w), (j * n + i) * 4);
  const out = new Float32Array((grid + ring.length) * 4);
  for (let v = 0; v < grid; v++) {
    const gx = Math.min(CELLS - 1e-6, Math.max(0, (pos[v * 3]! - x0) / step));
    const gz = Math.min(CELLS - 1e-6, Math.max(0, (pos[v * 3 + 2]! - z0) / step));
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - j;
    for (let k = 0; k < 4; k++) {
      const at = (a: number, b: number) => coarse[((j + b) * n + i + a) * 4 + k]!;
      const top = at(0, 0) + (at(1, 0) - at(0, 0)) * fx;
      const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * fx;
      out[v * 4 + k] = top + (bottom - top) * fz;
    }
  }
  for (const [r, v] of ring.entries()) out.copyWithin((grid + r) * 4, v * 4, v * 4 + 4);
  return new THREE.BufferAttribute(out, 4);
}
