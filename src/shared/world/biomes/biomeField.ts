import { EN_BIOMES } from "../../i18n/catalog/en/world/biomes";
import { localizeText } from "../../i18n/localize";
import { smoothstep } from "../../util/math";
import { Simplex2 } from "../../util/noise";
import type { TerrainField } from "../terrain";
import type { ToxicField } from "../toxicity";

/** The four biomes, in the order of their weights. */
export const BIOMES = ["meadow", "arid", "tundra", "toxic"] as const;
export type BiomeId = (typeof BIOMES)[number];
/** How much of each biome a spot is (meadow, arid, tundra, toxic): each 0..1, together 1. */
export type BiomeWeights = [number, number, number, number];

export const BIOME = {
  /** Always meadow this close to the spawn (m). */
  SPAWN_RADIUS: 140,
  /** The other biomes have faded fully in by this distance (m). */
  OPEN_RADIUS: 200,
  /** Toxic land starts where the air is this toxic and is all toxic from TOXIC_FULL. */
  TOXIC_FROM: 0.25,
  TOXIC_FULL: 0.42,
};

/** Display names (map panel, compass). */
export const BIOME_NAMES: Record<BiomeId, string> = localizeText(
  "biomes",
  { meadow: "Pradera", arid: "Desierto árido", tundra: "Tundra", toxic: "Páramo tóxico" },
  { en: EN_BIOMES },
);

/**
 * Where each biome lies, a pure function of the seed (server and client agree): a slow "heat" noise makes warm, dry
 * badlands (arid) and cold, high tundra (the cold reaches lower on high ground); toxic land follows the toxic air.
 * Near the spawn everything is meadow. The relief itself never changes: this only reads TerrainField.baseHeight.
 */
export class BiomeField {
  private readonly n: Simplex2;

  constructor(
    seed: number,
    private readonly terrain: TerrainField,
    private readonly toxic: ToxicField,
  ) {
    this.n = new Simplex2(seed ^ 0x5b10e5);
  }

  /** The land's heat, about -1..1: warm and dry over 0, cold under. */
  heat(x: number, z: number): number {
    return this.n.fbm(x * 0.0016 + 31.7, z * 0.0016 - 19.3, 3) * 1.25;
  }

  weights(x: number, z: number, out: BiomeWeights = [1, 0, 0, 0]): BiomeWeights {
    const open = smoothstep(BIOME.SPAWN_RADIUS, BIOME.OPEN_RADIUS, Math.hypot(x, z));
    if (open <= 0) return set(out, 1, 0, 0, 0);
    const heat = this.heat(x, z);
    const h = this.terrain.baseHeight(x, z);
    const tox = smoothstep(BIOME.TOXIC_FROM, BIOME.TOXIC_FULL, this.toxic.at(x, z));
    const clean = open * (1 - tox);
    const arid = smoothstep(0.12, 0.34, heat - smoothstep(12, 24, h) * 0.4) * clean;
    const tundra = smoothstep(0.12, 0.34, -heat + smoothstep(5, 18, h) * 0.5) * clean;
    const toxic = tox * open;
    const sum = arid + tundra + toxic;
    if (sum > 1) return set(out, 0, arid / sum, tundra / sum, toxic / sum);
    return set(out, 1 - sum, arid, tundra, toxic);
  }

  /** The biome that weighs most at (x, z). */
  at(x: number, z: number): BiomeId {
    const w = this.weights(x, z);
    let best = 0;
    for (let i = 1; i < 4; i++) if (w[i]! > w[best]!) best = i;
    return BIOMES[best]!;
  }
}

function set(out: BiomeWeights, a: number, b: number, c: number, d: number): BiomeWeights {
  out[0] = a;
  out[1] = b;
  out[2] = c;
  out[3] = d;
  return out;
}
