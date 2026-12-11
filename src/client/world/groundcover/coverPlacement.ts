import * as THREE from "three";
import { WORLD } from "../../../shared/data/constants";
import { mulberry32, smoothstep } from "../../../shared/util/math";
import { Simplex2 } from "../../../shared/util/noise";
import type { TreeSpawn } from "../../../shared/world/vegetation";
import { type BiomeWeights, VEG_CHUNK, type WorldGen } from "../../../shared/world/worldgen";

/** Ground plant kinds; each has two Blender variants (model index = kind * 2 + variant). */
export const COVER_KINDS = [
  "fern",
  "tallgrass",
  "flowers",
  "mushrooms",
  "reeds",
  "cactus",
  "frost_bulb",
  "spore_pod",
] as const;
export const FERN = 0;
export const TALL_GRASS = 1;
export const FLOWERS = 2;
export const MUSHROOMS = 3;
export const REEDS = 4;
export const CACTUS = 5;
export const FROST = 6;
export const SPORE = 7;

export function biomePlant([green, dry, cold, toxic]: BiomeWeights, h: number, roll: number) {
  const sea = WORLD.SEA_LEVEL;
  if (h < sea + 0.15) return -1;
  if (green > 0.52 && h <= sea + 1.6 && roll < 0.56 * green) return REEDS;
  if (h < sea + 1.1) return -1;
  if (dry > 0.48 && roll < dry * 0.083) return CACTUS;
  if (cold > 0.48 && roll < cold * 0.117) return FROST;
  if (toxic > 0.35 && roll < toxic * 0.132) return SPORE;
  return -1;
}

/** One chunk of ground plants, packed for instancing like the trees. */
export interface CoverChunk {
  mats: Float32Array;
  model: Uint8Array;
  pos: Float32Array; // x,z per plant
  tints: Float32Array;
}

const CELL = 1.9; // candidate spacing (m)
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Client-only plants. Choose a native species first, then fill the gaps with
 * legacy ground cover. No added draws from the random stream per cell.
 */
export class CoverPlacer {
  private readonly drift: Simplex2;
  private readonly bloom: Simplex2;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly spin = new THREE.Quaternion();
  private readonly n = new THREE.Vector3();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly w: BiomeWeights = [1, 0, 0, 0];

  constructor(private readonly world: WorldGen) {
    this.drift = new Simplex2(world.seed ^ 0x51ed27);
    this.bloom = new Simplex2(world.seed ^ 0x2c9277b5);
  }

  place(cx: number, cz: number, trees: TreeSpawn[]): CoverChunk {
    const w = this.world;
    const rand = mulberry32((Math.imul(cx, 0x27d4eb2f) ^ Math.imul(cz, 0x165667b1) ^ w.seed) >>> 0);
    const per = Math.floor(VEG_CHUNK / CELL);
    const step = VEG_CHUNK / per;
    const mats: number[] = [];
    const model: number[] = [];
    const pos: number[] = [];
    const tints: number[] = [];
    for (let j = 0; j < per; j++) {
      for (let i = 0; i < per; i++) {
        const x = cx * VEG_CHUNK + (i + rand()) * step;
        const z = cz * VEG_CHUNK + (j + rand()) * step;
        const r = rand();
        const r2 = rand();
        const r3 = rand();
        const r4 = rand();
        if (r > 0.62 || x * x + z * z < 49) continue; // most cells stay bare; keep the spawn clear
        const h = w.height(x, z);
        if (h < WORLD.SEA_LEVEL + 0.15 || h > 34) continue;
        const n = this.n.set(h - w.height(x + 0.6, z), 0.6, h - w.height(x, z + 0.6)).normalize();
        if (n.y < 0.87) continue; // rocky slopes stay bare, like the grass
        const kind = this.pick(x, z, h, r, trees);
        if (kind < 0 || w.nearDeposit(x, z, 1.2)) continue;

        const variant = kind === FLOWERS ? +(this.bloom.noise(x * 0.03 + 50, z * 0.03) < 0) : +(r2 < 0.5);
        // pick() has already filled the local biome weights for this plant.
        const [, dry, cold, toxic] = this.w;
        const snow = cold * smoothstep(3, 9, h);
        if (kind < MUSHROOMS && r2 < 0.87 * snow) continue;
        const size = 1 - 0.26 * dry - 0.3 * cold - 0.3 * snow - 0.48 * toxic;
        const scale = kind >= MUSHROOMS ? 0.8 + r4 * 0.6 : (0.75 + r4 * 0.55) * size;
        this.q.setFromUnitVectors(UP, n.lerp(UP, 0.4).normalize()).multiply(this.spin.setFromAxisAngle(UP, r3 * 6.283));
        this.m.compose(this.p.set(x, h - 0.04, z), this.q, this.s.setScalar(scale));
        mats.push(...this.m.elements);
        model.push(kind * 2 + variant);
        pos.push(x, z);
        tints.push(...this.tint(kind, x, z, r4));
      }
    }
    return {
      mats: Float32Array.from(mats),
      model: Uint8Array.from(model),
      pos: Float32Array.from(pos),
      tints: Float32Array.from(tints),
    };
  }

  /** Which plant (if any) grows here, from forest density, meadow drifts and nearby trunks. */
  private pick(x: number, z: number, h: number, r: number, trees: TreeSpawn[]): number {
    let near = 1e9;
    for (const t of trees) near = Math.min(near, (t.x - x) ** 2 + (t.z - z) ** 2);
    const dTree = Math.sqrt(near);
    if (dTree < 0.8) return -1; // inside a trunk
    const f = this.world.biomes.forest(x, z, h);
    const open = 1 - Math.min(1, f * 1.5);
    const [, arid, cold, toxic] = this.world.biomeWeights(x, z, this.w);
    const exotic = biomePlant(this.w, h, r);
    if (exotic >= 0 || h < WORLD.SEA_LEVEL + 1.1) return exotic;
    if (r > 1 - arid * 0.85 - cold * 0.45) return -1; // sparse cover out there
    const bloom = 1 - Math.min(1, arid * 1.5 + cold * 1.2 + toxic * 4); // no flowers in toxic land
    const chances = [
      [MUSHROOMS, f > 0.4 ? 0.05 * f * (dTree < 3.5 ? 1.8 : 0.25) : 0],
      [FERN, f > 0.2 ? 0.5 * f * (dTree < 7 ? 1 : 0.55) : 0],
      [FLOWERS, bloom * open * smoothstep(0.15, 0.5, this.bloom.noise(x * 0.07, z * 0.07)) * 0.6],
      [TALL_GRASS, open * (0.06 + smoothstep(-0.2, 0.45, this.drift.noise(x * 0.04, z * 0.04)) * 0.5) + f * 0.05],
    ] as const;
    let acc = 0;
    for (const [kind, p] of chances) {
      acc += p;
      if (r < acc) return kind;
    }
    return -1;
  }

  private tint(kind: number, x: number, z: number, r: number): [number, number, number] {
    const [, arid, cold, toxic] = this.w;
    if (kind >= REEDS) return [0.85 + r * 0.23, 0.92 + r * 0.16, 1];
    const [a, b, c] = this.plainTint(kind, x, z, r);
    const g = 1 - arid * 0.24 - toxic * 0.51;
    return [
      a * (1 + arid * 0.3 - cold * 0.3),
      b * g * (1 - cold * 0.1),
      c * (1 - arid * 0.6 + cold * 1.45 + toxic * 1.3),
    ];
  }

  private plainTint(kind: number, x: number, z: number, r: number): [number, number, number] {
    const k = 0.86 + r * 0.28;
    if (kind === FERN) return [k * 0.95, k, k * 0.88];
    if (kind === TALL_GRASS) {
      const dry = smoothstep(0.15, 0.7, this.drift.noise(x * 0.04 + 9, z * 0.04 - 4)); // straw-colored drifts
      return [k * (1 + 0.1 * dry), k * (1 + 0.05 * dry), k * (1 - 0.2 * dry)];
    }
    return [k, k, k];
  }
}
