import * as THREE from "three";
import { mulberry32 } from "../../../shared/util/math";
import { type BranchSpawn, TRUNK_RADIUS, type VegetationChunk } from "../../../shared/world/vegetation";
import type { CylinderCollider } from "../physics/Colliders";

/** A vegetation chunk pre-packed for fast instancing (matrices computed once on load). */
export interface PackedChunk {
  key: string;
  treeMats: Float32Array; // 16 floats per tree
  treeSpecies: Uint8Array;
  treePos: Float32Array; // x,z per tree
  tints: Float32Array; // rgb per tree
  rockMats: Float32Array;
  rockVariant: Uint8Array;
  rockPos: Float32Array;
  branches: BranchSpawn[];
  branchMats: Float32Array;
  colliders: CylinderCollider[];
}

const UP = new THREE.Vector3(0, 1, 0);

export const chunkKey = (cx: number, cz: number) => `${cx},${cz}`;

/** Compute instance matrices, per-tree tints and colliders for one chunk. */
export function packChunk(c: VegetationChunk): PackedChunk {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const spin = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const rand = mulberry32((c.cx * 73856093) ^ (c.cz * 19349663));
  const colliders: CylinderCollider[] = [];

  const treeMats = new Float32Array(c.trees.length * 16);
  const tints = new Float32Array(c.trees.length * 3);
  c.trees.forEach((t, i) => {
    s.set(t.scale, t.scale * (0.9 + rand() * 0.2), t.scale);
    m.compose(p.set(t.x, t.y, t.z), q.setFromAxisAngle(UP, t.rot), s).toArray(treeMats, i * 16);
    const k = 0.85 + rand() * 0.3;
    tints.set([k * (0.95 + rand() * 0.1), k, k * (0.85 + rand() * 0.2)], i * 3);
    const r = TRUNK_RADIUS[t.species] * t.scale;
    if (r > 0) colliders.push({ x: t.x, z: t.z, radius: r, bottom: t.y - 1, top: t.y + 6 * t.scale });
  });

  const rockMats = new Float32Array(c.rocks.length * 16);
  c.rocks.forEach((r, i) => {
    const ny = Math.sqrt(Math.max(0, 1 - r.nx * r.nx - r.nz * r.nz));
    n.set(r.nx, ny, r.nz).lerp(UP, 0.5).normalize();
    q.setFromUnitVectors(UP, n).multiply(spin.setFromAxisAngle(UP, r.rot));
    m.compose(p.set(r.x, r.y, r.z), q, s.set(r.sx, r.sy, r.sz)).toArray(rockMats, i * 16);
    const big = Math.max(r.sx, r.sz);
    if (big > 0.45) colliders.push({ x: r.x, z: r.z, radius: big * 0.85, bottom: r.y - 1, top: r.y + r.sy * 0.8 });
  });

  const branchMats = new Float32Array(c.branches.length * 16);
  c.branches.forEach((b, i) => {
    m.compose(p.set(b.x, b.y, b.z), q.setFromAxisAngle(UP, b.rot), s.set(1, 1, 1)).toArray(branchMats, i * 16);
  });

  return {
    key: chunkKey(c.cx, c.cz),
    treeMats,
    treeSpecies: Uint8Array.from(c.trees.map((t) => t.species)),
    treePos: Float32Array.from(c.trees.flatMap((t) => [t.x, t.z])),
    tints,
    rockMats,
    rockVariant: Uint8Array.from(c.rocks.map((r) => r.variant)),
    rockPos: Float32Array.from(c.rocks.flatMap((r) => [r.x, r.z])),
    branches: c.branches,
    branchMats,
    colliders,
  };
}
