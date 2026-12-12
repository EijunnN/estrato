import * as THREE from "three";
import type { BranchSpawn, VegetationChunk } from "../../../shared/world/vegetation";
import type { WorldGen } from "../../../shared/world/worldgen";
import { InstancePool } from "../../render/InstancePool";
import type { QualitySettings } from "../../render/Quality";
import { GroundCover } from "../groundcover/GroundCover";
import { bindModel, VARIANTS } from "../models/modelLibrary";
import type { Colliders } from "../physics/Colliders";
import { RockPools } from "../rock/RockPools";
import type { ChunkListener } from "../streaming/ChunkManager";
import { buildRevision, hiddenBush } from "../terrain/siteMask";
import { createBranchGeometry, createBranchHighlight } from "./branchGeometry";
import { chunkKey, type PackedChunk, packChunk } from "./chunkData";
import { TreePools } from "./TreePools";
import { createBarkMaterial } from "./treeMaterials";

const NEAR = 60; // full-detail trees and rocks (and their shadows) within this radius
const FAR = 300;
const BRANCH_VIS = 90;

/**
 * Streams trees, bushes, boulders, branch piles and ground plants from loaded
 * chunks into instanced pools (a few dozen draw calls regardless of how many
 * exist). Every ~0.2 s instances are re-bucketed by distance into detailed /
 * simplified LODs; only the detailed ring casts shadows.
 */
export class Vegetation implements ChunkListener {
  readonly group = new THREE.Group();
  readonly time = { value: 0 };
  /** Branch ids currently taken (server state + local prediction). */
  readonly taken = new Set<number>();
  /** Visible, available branches near the camera (for interaction). */
  readonly nearbyBranches: BranchSpawn[] = [];
  /** Trees cut down (server state): not drawn, no collider. */
  readonly felled = new Set<number>();
  readonly chunks = new Map<string, PackedChunk>();
  readonly trees: TreePools;
  private readonly rocks: RockPools;
  private readonly cover: GroundCover;
  private readonly branches: InstancePool[] = [];
  private readonly branchGeos: THREE.BufferGeometry[] = [];
  private readonly highlight: THREE.Mesh;
  private readonly lastFocus = new THREE.Vector3(1e9, 0, 0);
  private coverVersion = -1;
  private dirty = true;
  private timer = 0;

  constructor(
    private readonly colliders: Colliders,
    private readonly world: WorldGen,
    quality: QualitySettings,
  ) {
    this.trees = new TreePools(this.time);
    this.rocks = new RockPools();
    this.cover = new GroundCover(world, this.time, quality.grassRadius * 0.8);
    const fallback = createBranchGeometry();
    const bark = createBarkMaterial("#ffffff", true);
    for (let v = 0; v < VARIANTS.branches; v++) {
      const pool = new InstancePool(fallback, bark, 1024, true);
      this.branchGeos.push(fallback);
      bindModel(pool, `branches_${v}_lod0`, (geo) => {
        this.branchGeos[v] = geo;
      });
      this.branches.push(pool);
    }
    this.highlight = createBranchHighlight(fallback);
    for (const p of [...this.allPools(), ...this.cover.all]) this.group.add(p.mesh);
    this.group.add(this.highlight);
  }

  // ---- ChunkListener ----
  onVegetationLoad(c: VegetationChunk) {
    const packed = packChunk(c, (x, z) => this.world.biomeWeights(x, z));
    for (const col of packed.colliders) this.colliders.add(col, packed.key);
    for (const [id, trunk] of packed.trunks) if (this.felled.has(id)) this.colliders.remove(trunk, packed.key);
    this.chunks.set(packed.key, packed);
    this.cover.load(packed.key, c.cx, c.cz, c.trees);
    this.dirty = true;
  }

  onVegetationUnload(cx: number, cz: number) {
    const key = chunkKey(cx, cz);
    this.chunks.delete(key);
    this.cover.unload(key);
    this.colliders.removeOwner(key);
    this.dirty = true;
  }

  markBranchesDirty() {
    this.dirty = true;
  }

  /** A tree came down: stop drawing it and let players walk through. */
  fell(id: number) {
    this.felled.add(id);
    for (const c of this.chunks.values()) {
      const trunk = c.trunks.get(id);
      if (trunk) this.colliders.remove(trunk, c.key);
    }
    this.dirty = true;
  }

  setHighlight(b: BranchSpawn | null) {
    this.highlight.visible = b !== null;
    if (!b) return;
    this.highlight.geometry = this.branchGeos[b.id % VARIANTS.branches]!;
    this.highlight.position.set(b.x, b.y, b.z);
    this.highlight.rotation.set(0, b.rot, 0);
  }

  update(dt: number, focus: THREE.Vector3) {
    this.time.value += dt;
    this.timer += dt;
    if (
      !this.dirty &&
      this.coverVersion === buildRevision &&
      (this.timer < 0.2 || focus.distanceToSquared(this.lastFocus) < 4)
    )
      return;
    this.coverVersion = buildRevision;
    this.timer = 0;
    this.dirty = false;
    this.lastFocus.copy(focus);
    this.rebucket(focus);
  }

  private *allPools(): Generator<InstancePool> {
    yield* this.trees.all;
    yield* this.rocks.all;
    yield* this.branches;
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
        if (d2 > far2 || this.felled.has(c.treeIds[i]!)) continue;
        if (hiddenBush(c.treeSpecies[i]!, c.treePos[i * 2]!, c.treePos[i * 2 + 1]!)) continue;
        this.trees.push(c.treeSpecies[i]!, c.treeVariant[i]!, d2 < near2 ? 0 : 1, c.treeMats, i, c.tints);
      }
      for (let i = 0; i < c.rockVariant.length; i++) {
        const d2 = dist2(c.rockPos[i * 2]!, c.rockPos[i * 2 + 1]!);
        if (d2 > far2) continue;
        this.rocks.push(c.rockVariant[i]!, d2 < near2 ? 0 : 1, c.rockMats, i);
      }
      c.branches.forEach((b, i) => {
        if (this.taken.has(b.id) || dist2(b.x, b.z) > bv2) return;
        this.branches[b.id % VARIANTS.branches]!.push(c.branchMats, i);
        this.nearbyBranches.push(b);
      });
    }
    for (const p of this.allPools()) p.commit();
    this.cover.rebucket(f);
  }
}
