import { WORLD } from "../data/constants";
import { mulberry32, smoothstep } from "../util/math";
import { Simplex2 } from "../util/noise";
import { biomeRocks, biomeSpecies } from "./biomes/biomeFlora";
import { branchId, treeId, VEG_CHUNK } from "./ids";
import type { WorldGen } from "./worldgen";

export enum Species {
  Broadleaf = 0,
  Spire = 1,
  Bush = 2,
}
export const SPECIES_COUNT = 3;

export interface TreeSpawn {
  /** Stable id (chunk + index): felled trees are stored by it. */
  id: number;
  x: number;
  y: number;
  z: number;
  species: Species;
  scale: number;
  rot: number;
}

/** A pile of dry branches on the ground: collectible fuel (server-authoritative). */
export interface BranchSpawn {
  id: number;
  x: number;
  y: number;
  z: number;
  rot: number;
}

/** Decorative boulder. `variant` picks one of a few procedural shapes. */
export interface RockSpawn {
  x: number;
  y: number;
  z: number;
  variant: number;
  sx: number;
  sy: number;
  sz: number;
  rot: number;
  /** Surface normal for alignment. */
  nx: number;
  nz: number;
}

export interface VegetationChunk {
  cx: number;
  cz: number;
  trees: TreeSpawn[];
  rocks: RockSpawn[];
  branches: BranchSpawn[];
}

/** Trunk collision radius per species at scale 1 (bushes are walk-through). */
export const TRUNK_RADIUS = [0.32, 0.26, 0] as const;
export const ROCK_VARIANTS = 4;

/**
 * Biome masks. Pure functions of the seed so server and client agree on where
 * forests (and therefore branches) are.
 */
export class Biomes {
  private n: Simplex2;
  constructor(seed: number) {
    this.n = new Simplex2(seed ^ 0x7f4a7c15);
  }
  /** 0..1 forest density. */
  forest(x: number, z: number, h: number): number {
    const big = this.n.fbm(x * 0.0035, z * 0.0035, 3);
    const patch = this.n.noise(x * 0.02 + 40, z * 0.02 - 11);
    let f = smoothstep(-0.05, 0.35, big) * (0.7 + 0.3 * patch);
    f *= 1 - smoothstep(26, 44, h); // treeline
    return Math.max(0, f);
  }
  /** >0 favors spire trees (cooler/higher), <0 broadleaf. */
  climate(x: number, z: number, h: number): number {
    return this.n.noise(x * 0.006 - 70, z * 0.006 + 33) * 0.7 + smoothstep(8, 26, h) * 0.8 - 0.2;
  }
}

const hashChunk = (seed: number, cx: number, cz: number) => {
  let h = seed ^ 0x2545f491 ^ Math.imul(cx | 0, 0x9e3779b1) ^ Math.imul(cz | 0, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
};

/** Deterministic content of one 64 m vegetation chunk. */
export function generateVegetationChunk(world: WorldGen, cx: number, cz: number): VegetationChunk {
  const rand = mulberry32(hashChunk(world.seed, cx, cz));
  const trees: TreeSpawn[] = [];
  const rocks: RockSpawn[] = [];
  const branches: BranchSpawn[] = [];
  const cell = 4.6;
  const per = Math.floor(VEG_CHUNK / cell);
  const x0 = cx * VEG_CHUNK,
    z0 = cz * VEG_CHUNK;
  const n = [0, 1, 0];

  const addBranch = (x: number, z: number) => {
    if (branches.length >= 63) return;
    const h = world.height(x, z);
    if (h < WORLD.SEA_LEVEL + 0.3 || world.nearDeposit(x, z, 0.5) || Math.hypot(x, z) < 6) return;
    branches.push({ id: branchId(cx, cz, branches.length), x, y: h, z, rot: rand() * Math.PI * 2 });
  };

  for (let j = 0; j < per; j++) {
    for (let i = 0; i < per; i++) {
      const x = x0 + (i + rand()) * (VEG_CHUNK / per);
      const z = z0 + (j + rand()) * (VEG_CHUNK / per);
      const r1 = rand(),
        r2 = rand(),
        r3 = rand(),
        r4 = rand(),
        r5 = rand();
      const h = world.height(x, z);
      if (h < WORLD.SEA_LEVEL + 0.6) continue;
      world.normal(x, z, n);
      const up = n[1]!;
      const f = world.biomes.forest(x, z, h);
      const steep = up < 0.86;

      // Boulders: more on slopes/highlands.
      if (
        r5 < 0.02 + (1 - up) * 0.35 + smoothstep(20, 40, h) * 0.05 &&
        !world.nearDeposit(x, z, 2) &&
        Math.hypot(x, z) > 10
      ) {
        const big = rand() < 0.15;
        const s = big ? 1.2 + rand() * 1.8 : 0.2 + rand() * 0.55;
        rocks.push({
          x,
          y: h - s * 0.15,
          z,
          variant: Math.floor(rand() * 4),
          sx: s * (0.8 + rand() * 0.4),
          sy: s * (0.7 + rand() * 0.4),
          sz: s * (0.8 + rand() * 0.4),
          rot: rand() * Math.PI * 2,
          nx: n[0]!,
          nz: n[2]!,
        });
        continue;
      }

      let species: Species | -1 = -1;
      if (!steep && r1 < f * 0.7)
        species = world.biomes.climate(x, z, h) + (r2 - 0.5) * 0.5 > 0 ? Species.Spire : Species.Broadleaf;
      else if (!steep && r1 < 0.045 + f * 0.95) species = Species.Bush;
      if (species === -1) {
        if (r3 < 0.006 && !steep) addBranch(x, z); // stray branches in open meadows
        continue;
      }
      if (Math.hypot(x, z) < (species === Species.Bush ? 8 : 11)) continue; // spawn clearing
      if (world.nearDeposit(x, z, species === Species.Bush ? 1 : 3)) continue;

      const scale = species === Species.Bush ? 0.7 + r2 * 0.7 : 0.75 + r2 * 0.6;
      const kind = biomeSpecies(world.biomeWeights(x, z), species, (r3 * 9301 + r4 * 49297) % 1); // ids and draws unchanged
      trees.push({ id: treeId(cx, cz, trees.length), x, y: h, z, species: kind, scale, rot: r4 * Math.PI * 2 });
      if (species !== Species.Bush && r3 < 0.16) {
        const a = rand() * Math.PI * 2;
        const d = 1.6 + rand() * 2.2;
        addBranch(x + Math.cos(a) * d, z + Math.sin(a) * d);
      }
    }
  }
  rocks.push(...biomeRocks(world, cx, cz));
  return { cx, cz, trees, rocks, branches };
}

/** True if a standing tree trunk is within `r` of (x, z) (felled ones, by id, no longer count). */
export function treeInTheWay(
  world: Pick<WorldGen, "vegetationChunk">,
  x: number,
  z: number,
  r: number,
  felled?: (id: number) => boolean,
): boolean {
  const c0x = Math.floor((x - r - 2) / VEG_CHUNK);
  const c1x = Math.floor((x + r + 2) / VEG_CHUNK);
  const c0z = Math.floor((z - r - 2) / VEG_CHUNK);
  const c1z = Math.floor((z + r + 2) / VEG_CHUNK);
  for (let cx = c0x; cx <= c1x; cx++) {
    for (let cz = c0z; cz <= c1z; cz++) {
      for (const t of world.vegetationChunk(cx, cz).trees) {
        const trunk = TRUNK_RADIUS[t.species] * t.scale;
        if (trunk <= 0 || felled?.(t.id)) continue;
        if (Math.hypot(t.x - x, t.z - z) < r + trunk) return true;
      }
    }
  }
  return false;
}
