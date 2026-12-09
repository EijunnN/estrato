import { WORLD } from "../../data/constants";
import { mulberry32 } from "../../util/math";
import { VEG_CHUNK } from "../ids";
import { ROCK_VARIANTS, type RockSpawn, Species } from "../vegetation";
import type { WorldGen } from "../worldgen";
import type { BiomeWeights } from "./biomeField";

/**
 * A tree's species in its biome. Only ever a smaller trunk (or none), so no saved factory finds a new trunk in its
 * way and every tree keeps its id: in dry land most trees are dry scrub (bushes), on cold land broadleaves give way to
 * dark pines (spires). `roll` is the tree's own 0..1 draw.
 */
export function biomeSpecies(w: BiomeWeights, species: Species, roll: number): Species {
  if (species === Species.Bush) return species;
  if (roll < w[1] * 0.92) return Species.Bush;
  if (species === Species.Broadleaf && roll < w[2] * 1.1 + w[3] * 0.5) return Species.Spire;
  return species;
}

/** Stones strewn over the badlands: small enough to walk over (no collider), from their own random draws. */
export function biomeRocks(world: WorldGen, cx: number, cz: number): RockSpawn[] {
  const rand = mulberry32((Math.imul(cx, 0x632be5ab) ^ Math.imul(cz, 0x9e3779b1) ^ world.seed ^ 0xa51d) >>> 0);
  const out: RockSpawn[] = [];
  const n = [0, 1, 0];
  const w: BiomeWeights = [1, 0, 0, 0];
  for (let i = 0; i < 48; i++) {
    const x = (cx + rand()) * VEG_CHUNK;
    const z = (cz + rand()) * VEG_CHUNK;
    const roll = rand();
    const size = 0.16 + rand() * 0.26;
    const variant = Math.floor(rand() * ROCK_VARIANTS);
    const turn = rand() * Math.PI * 2;
    if (roll > world.biomeWeights(x, z, w)[1] * 0.75) continue;
    const h = world.height(x, z);
    if (h < WORLD.SEA_LEVEL + 0.5 || world.nearDeposit(x, z, 1.5)) continue;
    world.normal(x, z, n);
    const s = (k: number) => size * (0.75 + ((roll * 7 + k) % 1) * 0.5);
    out.push({
      x,
      y: h - size * 0.2,
      z,
      variant,
      sx: s(0.1),
      sy: s(0.5) * 0.7,
      sz: s(0.9),
      rot: turn,
      nx: n[0]!,
      nz: n[2]!,
    });
  }
  return out;
}
