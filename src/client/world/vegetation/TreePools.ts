import * as THREE from "three";
import { SPECIES_COUNT, TRUNK_RADIUS } from "../../../shared/world/vegetation";
import { InstancePool } from "../../render/InstancePool";
import { bindModel, foliageAtlas, VARIANTS } from "../models/modelLibrary";
import { createBarkMaterial, createFoliageMaterial, createLeafShadowMaterial } from "./treeMaterials";

const NEAR_CAP = 700; // detailed trees fit in a 60 m ring
const FAR_CAP = 6000;
const SPECIES = ["broadleaf", "spire", "bush"] as const;

/** Model variants per species (indexed by `Species`). */
export const TREE_VARIANTS = SPECIES.map((s) => VARIANTS[s]);

/** Pools for one model: [lod] per part; bushes have no trunk. */
interface ModelPools {
  trunk: [InstancePool, InstancePool] | null;
  foliage: [InstancePool, InstancePool];
}

/**
 * Instanced pools for every tree model (species × variant × LOD × part).
 * Pools start empty and hidden; geometry is swapped in once the GLB arrives.
 */
export class TreePools {
  readonly all: InstancePool[] = [];
  private readonly models: ModelPools[][] = [];

  constructor(time: THREE.IUniform<number>) {
    const atlas = foliageAtlas();
    const bark = createBarkMaterial();
    const foliage = createFoliageMaterial(time, atlas);
    const leafShadow = createLeafShadowMaterial(atlas);
    for (let s = 0; s < SPECIES_COUNT; s++) {
      const variants: ModelPools[] = [];
      for (let v = 0; v < TREE_VARIANTS[s]!; v++) {
        const name = (lod: number, part: string) => `${SPECIES[s]}_${v}_lod${lod}_${part}`;
        const pair = (mat: THREE.Material, part: string, tinted: boolean): [InstancePool, InstancePool] => [
          this.pool(mat, NEAR_CAP, true, tinted, name(0, part)),
          this.pool(mat, FAR_CAP, false, tinted, name(1, part)),
        ];
        const model: ModelPools = {
          trunk: TRUNK_RADIUS[s]! > 0 ? pair(bark, "trunk", false) : null,
          foliage: pair(foliage, "foliage", true),
        };
        for (const p of model.foliage) p.mesh.customDepthMaterial = leafShadow;
        variants.push(model);
      }
      this.models.push(variants);
    }
  }

  /** Detailed pools of one model (for single-tree copies, e.g. a falling tree). */
  detailed(species: number, variant: number): { trunk: InstancePool | null; foliage: InstancePool } {
    const model = this.models[species]![variant]!;
    return { trunk: model.trunk?.[0] ?? null, foliage: model.foliage[0] };
  }

  /** Append tree `i` of a packed chunk to the pools of its model and LOD. */
  push(species: number, variant: number, lod: 0 | 1, mats: Float32Array, i: number, tints: Float32Array) {
    const model = this.models[species]![variant]!;
    model.trunk?.[lod].push(mats, i);
    model.foliage[lod].push(mats, i, tints);
  }

  private pool(mat: THREE.Material, cap: number, shadows: boolean, tinted: boolean, model: string): InstancePool {
    const pool = new InstancePool(new THREE.BufferGeometry(), mat, cap, shadows, tinted);
    pool.mesh.visible = false;
    bindModel(pool, model);
    this.all.push(pool);
    return pool;
  }
}
