import { WORLD } from "../data/constants";
import { mulberry32 } from "../util/math";
import { REGION_SIZE } from "./ids";
import type { TerrainField } from "./terrain";
import { TOXIC, type ToxicField } from "./toxicity";

/**
 * Uranium: the endgame ore, only far from the base (past MIN_DIST), so it takes a train or a drone line to bring home.
 * Every world holds at least one deposit between ANCHOR_MIN and ANCHOR_MAX from the spawn, on dry, even land
 * (`pickUraniumAnchor`); further out, a share of the region deposits are uranium too.
 */
export const URANIUM = {
  MIN_DIST: 320,
  ANCHOR_MIN: 330,
  ANCHOR_MAX: 420,
  /** Share of region deposits past MIN_DIST that hold uranium (outside toxic air, where titanium grows). */
  SHARE: 0.12,
  /** The guaranteed deposit keeps this far from the toxic pocket's titanium. */
  AWAY_FROM_TITANIUM: 70,
};
/** The guaranteed deposit keeps this far from region borders (deposits keep 22 m; this leaves room). */
const BORDER = 30;

const inside = (v: number) => {
  const local = v - Math.floor(v / REGION_SIZE) * REGION_SIZE;
  return local > BORDER && local < REGION_SIZE - BORDER;
};

/** Dry and even enough over a deposit's whole leveled pad (stricter than makeDeposit, so it never refuses it). */
function firm(terrain: TerrainField, x: number, z: number): boolean {
  let min = Infinity;
  let max = -Infinity;
  for (let ring = 0; ring <= 4; ring++)
    for (let k = 0; k < (ring ? 12 : 1); k++) {
      const a = (k / 12) * Math.PI * 2;
      const h = terrain.baseHeight(x + Math.cos(a) * ring * 1.5, z + Math.sin(a) * ring * 1.5);
      min = Math.min(min, h);
      max = Math.max(max, h);
    }
  return min > WORLD.SEA_LEVEL + 1.2 && max - min < 1.6;
}

/** The guaranteed uranium deposit's center: the first firm candidate in clean air, away from the titanium pocket. */
export function pickUraniumAnchor(seed: number, terrain: TerrainField, toxic: ToxicField): { x: number; z: number } {
  const rand = mulberry32(seed ^ 0x02a7e1);
  let fallback: { x: number; z: number } | null = null;
  for (let i = 0; i < 800; i++) {
    const a = rand() * Math.PI * 2;
    const d = URANIUM.ANCHOR_MIN + 8 + rand() * (URANIUM.ANCHOR_MAX - URANIUM.ANCHOR_MIN - 16);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!inside(x) || !inside(z) || !firm(terrain, x, z)) continue;
    if (Math.hypot(x - toxic.anchor.x, z - toxic.anchor.z) < URANIUM.AWAY_FROM_TITANIUM) continue;
    if (toxic.at(x, z) <= TOXIC.THRESHOLD) return { x, z };
    fallback ??= { x, z };
  }
  return fallback ?? { x: URANIUM.ANCHOR_MIN + 20, z: 0 };
}

/** Does a region deposit at (x, z) hold uranium? Far out and on its own roll (`roll` 0..1, from its id). */
export const isUranium = (x: number, z: number, roll: number) =>
  Math.hypot(x, z) > URANIUM.MIN_DIST && roll < URANIUM.SHARE;
