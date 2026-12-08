import * as THREE from "three";
import { VEG_CHUNK } from "../../../shared/world/ids";
import { chunkKey, type PackedChunk } from "./chunkData";
import type { Vegetation } from "./Vegetation";

export interface TreeHit {
  id: number;
  chunk: PackedChunk;
  index: number;
  /** Where the ray meets the trunk. */
  point: THREE.Vector3;
  normal: THREE.Vector3;
}

/** Nearest standing trunk hit by the ray within `reach` (trunk colliders, a little fattened). */
export function pickTree(veg: Vegetation, o: THREE.Vector3, d: THREE.Vector3, reach: number): TreeHit | null {
  let best: TreeHit | null = null;
  let bestT = reach;
  const c0x = Math.floor((o.x - reach) / VEG_CHUNK);
  const c0z = Math.floor((o.z - reach) / VEG_CHUNK);
  for (let cx = c0x; cx <= Math.floor((o.x + reach) / VEG_CHUNK); cx++) {
    for (let cz = c0z; cz <= Math.floor((o.z + reach) / VEG_CHUNK); cz++) {
      const chunk = veg.chunks.get(chunkKey(cx, cz));
      if (!chunk) continue;
      for (const [id, c] of chunk.trunks) {
        if (veg.felled.has(id) || Math.abs(c.x - o.x) > reach + 1 || Math.abs(c.z - o.z) > reach + 1) continue;
        const r = c.radius * 1.25;
        const ox = o.x - c.x;
        const oz = o.z - c.z;
        const a = d.x * d.x + d.z * d.z;
        const b = 2 * (ox * d.x + oz * d.z);
        const disc = b * b - 4 * a * (ox * ox + oz * oz - r * r);
        if (a < 1e-6 || disc < 0) continue;
        const t = (-b - Math.sqrt(disc)) / (2 * a);
        const y = o.y + d.y * t;
        if (t < 0 || t > bestT || y < c.bottom + 1 || y > c.top) continue;
        bestT = t;
        const point = o.clone().addScaledVector(d, t);
        const normal = new THREE.Vector3(point.x - c.x, 0, point.z - c.z).normalize();
        best = { id, chunk, index: chunk.treeIds.indexOf(id), point, normal };
      }
    }
  }
  return best;
}

/** The packed chunk and index of a tree, if its chunk is loaded. */
export function findTree(veg: Vegetation, id: number): { chunk: PackedChunk; index: number } | null {
  for (const chunk of veg.chunks.values()) {
    if (!chunk.trunks.has(id)) continue;
    return { chunk, index: chunk.treeIds.indexOf(id) };
  }
  return null;
}
