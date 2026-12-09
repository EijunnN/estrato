import * as THREE from "three";
import { CHUNK, CHUNK_RES, SPACING } from "../streaming/Ground";
import { type BiomeSampler, biomeAttribute } from "./biomeAttribute";

export { GLSL_TERRAIN_MASKS } from "./masks";
export { createTerrainMaterial } from "./terrainMaterial";

/**
 * Builds one terrain chunk mesh at a given level of detail from a height
 * sampler. Adds a skirt (vertical strip below the edges) so seams between
 * chunks of different LOD never show cracks. `biome` gives each vertex its biome weights (`aBiome`).
 */
export function buildChunkGeometry(
  cx: number,
  cz: number,
  res: number,
  sample: (ix: number, iz: number) => number,
  biome?: BiomeSampler,
): THREE.BufferGeometry {
  const step = CHUNK_RES / res; // grid vertices per quad
  const n = res + 1;
  const ix0 = cx * CHUNK_RES,
    iz0 = cz * CHUNK_RES;
  // Heights with a 1-vertex border for normals.
  const b = n + 2;
  const hs = new Float32Array(b * b);
  for (let j = -1; j <= n; j++)
    for (let i = -1; i <= n; i++) hs[(j + 1) * b + (i + 1)] = sample(ix0 + i * step, iz0 + j * step);
  const H = (i: number, j: number) => hs[(j + 1) * b + (i + 1)]!;

  const skirtVerts = res * 4;
  const vcount = n * n + skirtVerts;
  const pos = new Float32Array(vcount * 3);
  const nor = new Float32Array(vcount * 3);
  const d = SPACING * step;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = (j * n + i) * 3;
      pos[k] = (ix0 + i * step) * SPACING;
      pos[k + 1] = H(i, j);
      pos[k + 2] = (iz0 + j * step) * SPACING;
      const nx = -(H(i + 1, j) - H(i - 1, j)),
        ny = 2 * d,
        nz = -(H(i, j + 1) - H(i, j - 1));
      const l = Math.hypot(nx, ny, nz);
      nor[k] = nx / l;
      nor[k + 1] = ny / l;
      nor[k + 2] = nz / l;
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < res; j++) {
    for (let i = 0; i < res; i++) {
      const a = j * n + i,
        bb = (j + 1) * n + i,
        c = (j + 1) * n + i + 1,
        dd = j * n + i + 1;
      idx.push(a, bb, dd, bb, c, dd);
    }
  }
  // Skirt: walk the border ring, duplicate each vertex lower, stitch.
  const ring: number[] = [];
  for (let i = 0; i < res; i++) ring.push(i); // top edge (j=0)
  for (let j = 0; j < res; j++) ring.push(j * n + res); // right edge
  for (let i = res; i > 0; i--) ring.push(res * n + i); // bottom edge
  for (let j = res; j > 0; j--) ring.push(j * n); // left edge
  const drop = 1.5 + step * 0.8;
  const base = n * n;
  ring.forEach((v, r) => {
    const k = (base + r) * 3;
    pos[k] = pos[v * 3]!;
    pos[k + 1] = pos[v * 3 + 1]! - drop;
    pos[k + 2] = pos[v * 3 + 2]!;
    nor[k] = nor[v * 3]!;
    nor[k + 1] = nor[v * 3 + 1]!;
    nor[k + 2] = nor[v * 3 + 2]!;
  });
  for (let r = 0; r < ring.length; r++) {
    const a = ring[r]!,
      bb = ring[(r + 1) % ring.length]!;
    const sa = base + r,
      sb = base + ((r + 1) % ring.length);
    idx.push(a, sa, bb, bb, sa, sb, a, bb, sa, bb, sb, sa); // both windings: skirt visible from any side
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  if (biome) geo.setAttribute("aBiome", biomeAttribute(pos, n * n, ring, cx * CHUNK, cz * CHUNK, CHUNK, biome));
  geo.setIndex(
    vcount > 65535
      ? new THREE.BufferAttribute(new Uint32Array(idx), 1)
      : new THREE.BufferAttribute(new Uint16Array(idx), 1),
  );
  geo.computeBoundingSphere();
  return geo;
}
