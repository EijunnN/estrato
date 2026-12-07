import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mulberry32 } from "../../shared/math";
import { ROCK_VARIANTS, SPECIES_COUNT, Species, TRUNK_RADIUS, type BranchSpawn, type VegetationChunk } from "../../shared/vegetation";
import type { ChunkListener } from "./ChunkManager";
import type { Colliders } from "./Colliders";
import { createRockGeometry } from "./RockGeometry";
import { createBarkMaterial, createFoliageMaterial, createTreeParts } from "./TreeGeometry";
import { createRockMaterial } from "./materials";

const NEAR = 60; // full-detail trees (and their shadows) within this radius
const FAR = 300;
const BRANCH_VIS = 90;

interface LoadedChunk {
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
}

/** InstancedMesh with a growable "used" count, filled each rebucket. */
class Pool {
  readonly mesh: THREE.InstancedMesh;
  count = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, readonly cap: number, shadows: boolean, color = false) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadows;
    this.mesh.receiveShadow = true;
    this.mesh.count = 0;
    if (color) this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
  }
  push(mats: Float32Array, i: number, tint?: Float32Array) {
    if (this.count >= this.cap) return -1;
    this.mesh.instanceMatrix.array.set(mats.subarray(i * 16, i * 16 + 16), this.count * 16);
    if (tint && this.mesh.instanceColor) this.mesh.instanceColor.array.set(tint.subarray(i * 3, i * 3 + 3), this.count * 3);
    return this.count++;
  }
  commit() {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** Procedural pile of dry branches lying on the ground. */
function createBranchGeometry(): THREE.BufferGeometry {
  const rand = mulberry32(4711);
  const parts: THREE.BufferGeometry[] = [];
  // Roughly parallel sticks (as if gathered/fallen together), a few crossing.
  for (let i = 0; i < 6; i++) {
    const len = 0.75 + rand() * 0.6;
    const g = new THREE.CylinderGeometry(0.02, 0.034, len, 6, 1);
    g.deleteAttribute("uv");
    g.rotateZ(Math.PI / 2 + (rand() - 0.5) * 0.12);
    g.rotateY((rand() - 0.5) * (i > 3 ? 1.6 : 0.45));
    g.translate((rand() - 0.5) * 0.3, 0.03 + (i > 3 ? 0.06 : 0.0) + rand() * 0.02, (i - 2.5) * 0.06 + (rand() - 0.5) * 0.05);
    parts.push(g);
    if (rand() < 0.7) {
      const t = new THREE.CylinderGeometry(0.008, 0.015, 0.3, 5, 1);
      t.deleteAttribute("uv");
      t.rotateZ(Math.PI / 2.6);
      t.rotateY(rand() * Math.PI * 2);
      t.translate((rand() - 0.5) * 0.4, 0.06 + i * 0.03, (rand() - 0.5) * 0.4);
      parts.push(t);
    }
  }
  return mergeGeometries(parts)!;
}

/**
 * Streams trees, bushes, boulders and branch piles from loaded chunks into a few
 * instanced pools (≈20 draw calls total regardless of how many plants exist).
 * Every ~0.2 s instances are re-bucketed by distance into detailed / simplified
 * LODs; only the detailed ring casts shadows.
 */
export class Vegetation implements ChunkListener {
  readonly group = new THREE.Group();
  readonly time = { value: 0 };
  private chunks = new Map<string, LoadedChunk>();
  private treePools: Pool[][] = []; // [species][lod*2 + part]
  private rockPools: Pool[] = [];
  private branchPool: Pool;
  private dirty = true;
  private lastFocus = new THREE.Vector3(1e9, 0, 0);
  private timer = 0;
  /** Branch ids currently taken (server state + local prediction). */
  readonly taken = new Set<number>();
  /** Visible, available branches near the camera (for interaction). */
  readonly nearbyBranches: BranchSpawn[] = [];
  private readonly highlight: THREE.Mesh;

  constructor(private readonly colliders: Colliders) {
    const bark = createBarkMaterial();
    const foliage = createFoliageMaterial(this.time);
    for (let s = 0; s < SPECIES_COUNT; s++) {
      const pools: Pool[] = [];
      for (const lod of [0, 1] as const) {
        const parts = createTreeParts(s as Species, lod);
        const cap = lod === 0 ? 3000 : 14000;
        pools.push(parts.trunk ? new Pool(parts.trunk, bark, cap, lod === 0) : (null as unknown as Pool));
        pools.push(new Pool(parts.foliage, foliage, cap, lod === 0, true));
      }
      this.treePools.push(pools);
      for (const p of pools) if (p) this.group.add(p.mesh);
    }
    const rockMat = createRockMaterial({ base: new THREE.Color("#8c8479"), veins: 0 });
    for (let v = 0; v < ROCK_VARIANTS; v++) {
      const pool = new Pool(createRockGeometry(7000 + v * 101, 3, 1.15), rockMat, 6000, true);
      this.rockPools.push(pool);
      this.group.add(pool.mesh);
    }
    const branchGeo = createBranchGeometry();
    this.branchPool = new Pool(branchGeo, createBarkMaterial("#7a5b3c"), 2048, true);
    this.group.add(this.branchPool.mesh);
    this.highlight = new THREE.Mesh(
      branchGeo,
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.2, 0.4), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.highlight.scale.setScalar(1.12);
    this.highlight.visible = false;
    this.group.add(this.highlight);
  }

  // ---- ChunkListener ----
  onVegetationLoad(c: VegetationChunk) {
    const key = `${c.cx},${c.cz}`;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const n = new THREE.Vector3();
    const rand = mulberry32((c.cx * 73856093) ^ (c.cz * 19349663));

    const treeMats = new Float32Array(c.trees.length * 16);
    const tints = new Float32Array(c.trees.length * 3);
    c.trees.forEach((t, i) => {
      q.setFromAxisAngle(up, t.rot);
      const squash = 0.9 + rand() * 0.2;
      s.set(t.scale, t.scale * squash, t.scale);
      p.set(t.x, t.y, t.z);
      m.compose(p, q, s).toArray(treeMats, i * 16);
      const k = 0.85 + rand() * 0.3;
      tints[i * 3] = k * (0.95 + rand() * 0.1);
      tints[i * 3 + 1] = k;
      tints[i * 3 + 2] = k * (0.85 + rand() * 0.2);
      const r = TRUNK_RADIUS[t.species] * t.scale;
      if (r > 0) this.colliders.add({ x: t.x, z: t.z, radius: r, bottom: t.y - 1, top: t.y + 6 * t.scale }, key);
    });
    const rockMats = new Float32Array(c.rocks.length * 16);
    c.rocks.forEach((r, i) => {
      n.set(r.nx, Math.sqrt(Math.max(0, 1 - r.nx * r.nx - r.nz * r.nz)), r.nz).lerp(up, 0.5).normalize();
      q.setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, r.rot));
      m.compose(p.set(r.x, r.y, r.z), q, s.set(r.sx, r.sy, r.sz)).toArray(rockMats, i * 16);
      const big = Math.max(r.sx, r.sz);
      if (big > 0.45) this.colliders.add({ x: r.x, z: r.z, radius: big * 0.85, bottom: r.y - 1, top: r.y + r.sy * 0.8 }, key);
    });
    const branchMats = new Float32Array(c.branches.length * 16);
    c.branches.forEach((b, i) => m.compose(p.set(b.x, b.y, b.z), q.setFromAxisAngle(up, b.rot), s.set(1, 1, 1)).toArray(branchMats, i * 16));

    this.chunks.set(key, {
      key,
      treeMats,
      treeSpecies: Uint8Array.from(c.trees.map((t) => t.species)),
      treePos: Float32Array.from(c.trees.flatMap((t) => [t.x, t.z])),
      tints,
      rockMats,
      rockVariant: Uint8Array.from(c.rocks.map((r) => r.variant)),
      rockPos: Float32Array.from(c.rocks.flatMap((r) => [r.x, r.z])),
      branches: c.branches,
      branchMats,
    });
    this.dirty = true;
  }

  onVegetationUnload(cx: number, cz: number) {
    const key = `${cx},${cz}`;
    this.chunks.delete(key);
    this.colliders.removeOwner(key);
    this.dirty = true;
  }

  markBranchesDirty() {
    this.dirty = true;
  }

  setHighlight(b: BranchSpawn | null) {
    this.highlight.visible = !!b;
    if (b) {
      this.highlight.position.set(b.x, b.y, b.z);
      this.highlight.rotation.set(0, b.rot, 0);
    }
  }

  update(dt: number, focus: THREE.Vector3) {
    this.time.value += dt;
    this.timer += dt;
    if (!this.dirty && (this.timer < 0.2 || focus.distanceToSquared(this.lastFocus) < 4)) return;
    this.timer = 0;
    this.dirty = false;
    this.lastFocus.copy(focus);
    this.rebucket(focus);
  }

  private rebucket(f: THREE.Vector3) {
    for (const pools of this.treePools) for (const p of pools) if (p) p.count = 0;
    for (const p of this.rockPools) p.count = 0;
    this.branchPool.count = 0;
    this.nearbyBranches.length = 0;
    const near2 = NEAR * NEAR, far2 = FAR * FAR, bv2 = BRANCH_VIS * BRANCH_VIS;

    for (const c of this.chunks.values()) {
      for (let i = 0; i < c.treeSpecies.length; i++) {
        const dx = c.treePos[i * 2]! - f.x, dz = c.treePos[i * 2 + 1]! - f.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > far2) continue;
        const pools = this.treePools[c.treeSpecies[i]!]!;
        const base = d2 < near2 ? 0 : 2;
        pools[base]?.push(c.treeMats, i);
        pools[base + 1]!.push(c.treeMats, i, c.tints);
      }
      for (let i = 0; i < c.rockVariant.length; i++) {
        const dx = c.rockPos[i * 2]! - f.x, dz = c.rockPos[i * 2 + 1]! - f.z;
        if (dx * dx + dz * dz > far2) continue;
        this.rockPools[c.rockVariant[i]!]!.push(c.rockMats, i);
      }
      c.branches.forEach((b, i) => {
        if (this.taken.has(b.id)) return;
        const dx = b.x - f.x, dz = b.z - f.z;
        if (dx * dx + dz * dz > bv2) return;
        this.branchPool.push(c.branchMats, i);
        this.nearbyBranches.push(b);
      });
    }
    for (const pools of this.treePools) for (const p of pools) p?.commit();
    for (const p of this.rockPools) p.commit();
    this.branchPool.commit();
  }
}
