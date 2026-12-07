import * as THREE from "three";
import {
  type BranchSpawn,
  ROCK_VARIANTS,
  SPECIES_COUNT,
  type Species,
  type VegetationChunk,
} from "../../../shared/world/vegetation";
import { InstancePool } from "../../render/InstancePool";
import type { Colliders } from "../physics/Colliders";
import { createRockGeometry } from "../rock/rockGeometry";
import { createRockMaterial } from "../rock/rockMaterial";
import type { ChunkListener } from "../streaming/ChunkManager";
import { createBranchGeometry, createBranchHighlight } from "./branchGeometry";
import { chunkKey, type PackedChunk, packChunk } from "./chunkData";
import { createBarkMaterial, createFoliageMaterial, createTreeParts } from "./treeSpecies";

const NEAR = 60; // full-detail trees (and their shadows) within this radius
const FAR = 300;
const BRANCH_VIS = 90;

/** Pools for one species: [lod][part]; bushes have no trunk. */
interface SpeciesPools {
  trunk: [InstancePool | null, InstancePool | null];
  foliage: [InstancePool, InstancePool];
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
  /** Branch ids currently taken (server state + local prediction). */
  readonly taken = new Set<number>();
  /** Visible, available branches near the camera (for interaction). */
  readonly nearbyBranches: BranchSpawn[] = [];

  private readonly chunks = new Map<string, PackedChunk>();
  private readonly species: SpeciesPools[] = [];
  private readonly rocks: InstancePool[] = [];
  private readonly branches: InstancePool;
  private readonly highlight: THREE.Mesh;
  private readonly lastFocus = new THREE.Vector3(1e9, 0, 0);
  private dirty = true;
  private timer = 0;

  constructor(private readonly colliders: Colliders) {
    const bark = createBarkMaterial();
    const foliage = createFoliageMaterial(this.time);
    for (let s = 0; s < SPECIES_COUNT; s++) {
      const near = createTreeParts(s as Species, 0);
      const far = createTreeParts(s as Species, 1);
      const trunk = (g: THREE.BufferGeometry | null, cap: number, sh: boolean) =>
        g ? new InstancePool(g, bark, cap, sh) : null;
      this.species.push({
        trunk: [trunk(near.trunk, 3000, true), trunk(far.trunk, 14000, false)],
        foliage: [
          new InstancePool(near.foliage, foliage, 3000, true, true),
          new InstancePool(far.foliage, foliage, 14000, false, true),
        ],
      });
    }
    const rockMat = createRockMaterial({ base: new THREE.Color("#8c8479"), veins: 0 });
    for (let v = 0; v < ROCK_VARIANTS; v++)
      this.rocks.push(new InstancePool(createRockGeometry(7000 + v * 101, 3, 1.15), rockMat, 6000, true));
    const branchGeo = createBranchGeometry();
    this.branches = new InstancePool(branchGeo, createBarkMaterial("#7a5b3c"), 2048, true);
    this.highlight = createBranchHighlight(branchGeo);
    for (const p of this.allPools()) this.group.add(p.mesh);
    this.group.add(this.highlight);
  }

  // ---- ChunkListener ----
  onVegetationLoad(c: VegetationChunk) {
    const packed = packChunk(c);
    for (const col of packed.colliders) this.colliders.add(col, packed.key);
    this.chunks.set(packed.key, packed);
    this.dirty = true;
  }

  onVegetationUnload(cx: number, cz: number) {
    const key = chunkKey(cx, cz);
    this.chunks.delete(key);
    this.colliders.removeOwner(key);
    this.dirty = true;
  }

  markBranchesDirty() {
    this.dirty = true;
  }

  setHighlight(b: BranchSpawn | null) {
    this.highlight.visible = b !== null;
    if (!b) return;
    this.highlight.position.set(b.x, b.y, b.z);
    this.highlight.rotation.set(0, b.rot, 0);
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

  private *allPools(): Generator<InstancePool> {
    for (const sp of this.species) {
      for (const t of sp.trunk) if (t) yield t;
      yield* sp.foliage;
    }
    yield* this.rocks;
    yield this.branches;
  }

  private rebucket(f: THREE.Vector3) {
    for (const p of this.allPools()) p.reset();
    this.nearbyBranches.length = 0;
    const near2 = NEAR * NEAR;
    const far2 = FAR * FAR;
    const bv2 = BRANCH_VIS * BRANCH_VIS;
    const dist2 = (x: number, z: number) => (x - f.x) ** 2 + (z - f.z) ** 2;

    for (const c of this.chunks.values()) {
      for (let i = 0; i < c.treeSpecies.length; i++) {
        const d2 = dist2(c.treePos[i * 2]!, c.treePos[i * 2 + 1]!);
        if (d2 > far2) continue;
        const sp = this.species[c.treeSpecies[i]!]!;
        const lod = d2 < near2 ? 0 : 1;
        sp.trunk[lod]?.push(c.treeMats, i);
        sp.foliage[lod].push(c.treeMats, i, c.tints);
      }
      for (let i = 0; i < c.rockVariant.length; i++) {
        if (dist2(c.rockPos[i * 2]!, c.rockPos[i * 2 + 1]!) > far2) continue;
        this.rocks[c.rockVariant[i]!]!.push(c.rockMats, i);
      }
      c.branches.forEach((b, i) => {
        if (this.taken.has(b.id) || dist2(b.x, b.z) > bv2) return;
        this.branches.push(c.branchMats, i);
        this.nearbyBranches.push(b);
      });
    }
    for (const p of this.allPools()) p.commit();
  }
}
