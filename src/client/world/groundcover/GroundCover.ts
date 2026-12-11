import * as THREE from "three";
import type { TreeSpawn } from "../../../shared/world/vegetation";
import { VEG_CHUNK, type WorldGen } from "../../../shared/world/worldgen";
import { InstancePool } from "../../render/InstancePool";
import { bindModel, foliageAtlas } from "../models/modelLibrary";
import { GRASS_EDGE, siteDistance } from "../terrain/siteMask";
import { createFoliageMaterial } from "../vegetation/treeMaterials";
import { COVER_KINDS, type CoverChunk, CoverPlacer, MUSHROOMS, REEDS } from "./coverPlacement";
import { createGlowMaterial } from "./glowMaterial";

const CAP = 2500; // per model

/**
 * Atlas leaves and vertex-colored biome plants around the camera: one
 * instanced pool per Blender model, refilled with whatever lies within the cover
 * radius. Plants shrink away near the edge (in the shader) so the ring never pops.
 */
export class GroundCover {
  readonly all: InstancePool[] = [];
  private readonly fade: THREE.IUniform<number>;
  private readonly placer: CoverPlacer;
  private readonly chunks = new Map<string, CoverChunk>();

  constructor(world: WorldGen, time: THREE.IUniform<number>, radius: number) {
    this.placer = new CoverPlacer(world);
    this.fade = { value: radius };
    const leaves = createFoliageMaterial(time, foliageAtlas(), { windHeight: 1.6, fade: this.fade });
    const glow = createGlowMaterial(time, this.fade);
    const reeds = createGlowMaterial(time, this.fade, true);
    COVER_KINDS.forEach((kind, k) => {
      const material = k === REEDS ? reeds : k >= MUSHROOMS ? glow : leaves;
      for (let v = 0; v < 2; v++) {
        const pool = new InstancePool(new THREE.BufferGeometry(), material, k >= REEDS ? 640 : CAP, false, true);
        pool.mesh.visible = false;
        bindModel(pool, `${kind}_${v}_lod0`);
        this.all.push(pool);
      }
    });
  }

  get radius() {
    return this.fade.value;
  }

  load(key: string, cx: number, cz: number, trees: TreeSpawn[]) {
    this.chunks.set(key, this.placer.place(cx, cz, trees));
  }

  unload(key: string) {
    this.chunks.delete(key);
  }

  /** Refill every pool with the plants within the cover radius of `f`. */
  rebucket(f: THREE.Vector3) {
    for (const p of this.all) p.reset();
    const r2 = this.radius ** 2;
    const reach2 = (this.radius + VEG_CHUNK * 1.42) ** 2; // first plant can sit in any corner
    for (const c of this.chunks.values()) {
      if (c.pos.length === 0) continue;
      if ((c.pos[0]! - f.x) ** 2 + (c.pos[1]! - f.z) ** 2 > reach2) continue; // whole chunk out of range
      for (let i = 0; i < c.model.length; i++) {
        if ((c.pos[i * 2]! - f.x) ** 2 + (c.pos[i * 2 + 1]! - f.z) ** 2 > r2) continue;
        if (siteDistance(c.pos[i * 2]!, c.pos[i * 2 + 1]!, 2) < (c.model[i]! >= REEDS * 2 ? 1.35 : GRASS_EDGE))
          continue;
        this.all[c.model[i]!]!.push(c.mats, i, c.tints);
      }
    }
    for (const p of this.all) p.commit();
  }
}
