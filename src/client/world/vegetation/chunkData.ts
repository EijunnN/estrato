import * as THREE from "three";
import { mulberry32 } from "../../../shared/util/math";
import { type BranchSpawn, TRUNK_RADIUS, type VegetationChunk } from "../../../shared/world/vegetation";
import type { BiomeWeights } from "../../../shared/world/worldgen";
import type { CylinderCollider } from "../physics/Colliders";
import { ROCK_SHAPES } from "../rock/RockPools";
import { TREE_VARIANTS } from "./TreePools";

/** A vegetation chunk pre-packed for fast instancing (matrices computed once on load). */
export interface PackedChunk {
  key: string;
  treeIds: number[];
  treeMats: Float32Array; // 16 floats per tree
  treeSpecies: Uint8Array;
  treeVariant: Uint8Array; // which model of the species
  treePos: Float32Array; // x,z per tree
  tints: Float32Array; // rgb per tree
  rockMats: Float32Array;
  rockVariant: Uint8Array;
  rockPos: Float32Array;
  branches: BranchSpawn[];
  branchMats: Float32Array;
  colliders: CylinderCollider[];
  /** Trunk collider per tree id (removed when the tree is felled). */
  trunks: Map<number, CylinderCollider>;
}

const UP = new THREE.Vector3(0, 1, 0);

/** Stable per-tree pick among the models of its species. */
function variantOf(x: number, z: number, count: number): number {
  let h = Math.imul(Math.floor(x * 8), 0x9e3779b1) ^ Math.imul(Math.floor(z * 8), 0x85ebca77);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) % count;
}

export const chunkKey = (cx: number, cz: number) => `${cx},${cz}`;

/** Foliage tint per biome (meadow, arid, tundra, toxic): dry olive scrub, dark blue-green pines, sickly yellow-green. */
const BIOME_TINT = [
  [1, 1, 1],
  [1.18, 0.98, 0.58],
  [0.62, 0.8, 0.78],
  [0.78, 0.9, 0.42],
] as const;

/** Compute instance matrices, per-tree tints (by biome too) and colliders for one chunk. */
export function packChunk(c: VegetationChunk, biome?: (x: number, z: number) => BiomeWeights): PackedChunk {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const spin = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const rand = mulberry32((c.cx * 73856093) ^ (c.cz * 19349663));
  const colliders: CylinderCollider[] = [];
  const trunks = new Map<number, CylinderCollider>();

  const treeMats = new Float32Array(c.trees.length * 16);
  const tints = new Float32Array(c.trees.length * 3);
  c.trees.forEach((t, i) => {
    s.set(t.scale, t.scale * (0.9 + rand() * 0.2), t.scale);
    m.compose(p.set(t.x, t.y, t.z), q.setFromAxisAngle(UP, t.rot), s).toArray(treeMats, i * 16);
    const k = 0.85 + rand() * 0.3;
    const tint = [k * (0.95 + rand() * 0.1), k, k * (0.85 + rand() * 0.2)];
    const w = biome?.(t.x, t.z) ?? [1, 0, 0, 0];
    for (let ch = 0; ch < 3; ch++) tint[ch]! *= w.reduce((s, v, b) => s + v * BIOME_TINT[b]![ch]!, 0);
    tints.set(tint, i * 3);
    const r = TRUNK_RADIUS[t.species] * t.scale;
    if (r <= 0) return;
    const trunk = { x: t.x, z: t.z, radius: r, bottom: t.y - 1, top: t.y + 6 * t.scale };
    colliders.push(trunk);
    trunks.set(t.id, trunk);
  });

  const rockMats = new Float32Array(c.rocks.length * 16);
  c.rocks.forEach((r, i) => {
    const ny = Math.sqrt(Math.max(0, 1 - r.nx * r.nx - r.nz * r.nz));
    n.set(r.nx, ny, r.nz).lerp(UP, 0.5).normalize();
    q.setFromUnitVectors(UP, n).multiply(spin.setFromAxisAngle(UP, r.rot));
    m.compose(p.set(r.x, r.y, r.z), q, s.set(r.sx, r.sy, r.sz)).toArray(rockMats, i * 16);
    const big = Math.max(r.sx, r.sz);
    const shape = ROCK_SHAPES[r.variant]!;
    if (big > 0.45)
      colliders.push({ x: r.x, z: r.z, radius: big * shape.radius, bottom: r.y - 1, top: r.y + r.sy * shape.top });
  });

  const branchMats = new Float32Array(c.branches.length * 16);
  c.branches.forEach((b, i) => {
    m.compose(p.set(b.x, b.y, b.z), q.setFromAxisAngle(UP, b.rot), s.set(1, 1, 1)).toArray(branchMats, i * 16);
  });

  return {
    key: chunkKey(c.cx, c.cz),
    treeIds: c.trees.map((t) => t.id),
    treeMats,
    treeSpecies: Uint8Array.from(c.trees.map((t) => t.species)),
    treeVariant: Uint8Array.from(c.trees.map((t) => variantOf(t.x, t.z, TREE_VARIANTS[t.species]))),
    treePos: Float32Array.from(c.trees.flatMap((t) => [t.x, t.z])),
    tints,
    rockMats,
    rockVariant: Uint8Array.from(c.rocks.map((r) => r.variant)),
    rockPos: Float32Array.from(c.rocks.flatMap((r) => [r.x, r.z])),
    branches: c.branches,
    branchMats,
    colliders,
    trunks,
  };
}
