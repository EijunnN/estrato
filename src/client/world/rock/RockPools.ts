import * as THREE from "three";
import { ROCK_VARIANTS } from "../../../shared/world/vegetation";
import { InstancePool } from "../../render/InstancePool";
import { bindModel } from "../models/modelLibrary";
import { createRockGeometry } from "./rockGeometry";
import { createRockMaterial } from "./rockMaterial";

/**
 * Collider proportions of each Blender boulder (radius and top, relative to the
 * spawn scale): mossy boulder, fractured rock, sandstone slab, menhir.
 */
export const ROCK_SHAPES = [
  { radius: 0.85, top: 0.8 },
  { radius: 0.85, top: 0.85 },
  { radius: 0.88, top: 0.48 },
  { radius: 0.52, top: 1.7 },
] as const;

const NEAR_CAP = 1500;
const FAR_CAP = 6000;
/** Placeholder albedo (linear) while the GLB loads: close to the baked stone tones. */
const FALLBACK_STONE = new THREE.Color(0.22, 0.2, 0.18);

/**
 * Decorative boulders: one detailed + one simplified pool per variant. Until the
 * models arrive (or if they fail) the old procedural rocks stand in for them.
 */
export class RockPools {
  readonly all: InstancePool[] = [];
  private readonly pools: [InstancePool, InstancePool][] = [];

  constructor() {
    const mat = createRockMaterial({ base: new THREE.Color("#ffffff"), veins: 0, baked: true });
    for (let v = 0; v < ROCK_VARIANTS; v++) {
      const fallback = tinted(createRockGeometry(7000 + v * 101, 3, 1.15));
      const pair = ([0, 1] as const).map((lod) => {
        const pool = new InstancePool(fallback, mat, lod === 0 ? NEAR_CAP : FAR_CAP, lod === 0);
        bindModel(pool, `rock_${v}_lod${lod}`);
        this.all.push(pool);
        return pool;
      });
      this.pools.push([pair[0]!, pair[1]!]);
    }
  }

  push(variant: number, lod: 0 | 1, mats: Float32Array, i: number) {
    this.pools[variant]![lod].push(mats, i);
  }
}

function tinted(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const col = geo.getAttribute("color") as THREE.BufferAttribute;
  for (let i = 0; i < col.count; i++)
    col.setXYZ(i, col.getX(i) * FALLBACK_STONE.r, col.getY(i) * FALLBACK_STONE.g, col.getZ(i) * FALLBACK_STONE.b);
  return geo;
}
