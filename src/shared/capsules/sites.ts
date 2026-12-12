import { WORLD } from "../data/constants";
import type { Cost } from "../data/recipes";
import { mulberry32 } from "../util/math";
import { BIOMES, type BiomeId } from "../world/biomes/biomeField";
import { treeInTheWay } from "../world/vegetation";
import type { WorldGen } from "../world/worldgen";

/** Crashed orbital capsules: where they lie and what each asks before its black box opens. */
export const CAPSULES = {
  /** Never closer to the spawn than this, nor further (m). */
  MIN_RADIUS: 150,
  MAX_RADIUS: 620,
  /** Between MIN_COUNT and MIN_COUNT + SPREAD of them. */
  MIN_COUNT: 10,
  SPREAD: 4,
  /** No two closer than this (m). */
  SPACING: 70,
  /** Players work a capsule from this far (m). */
  REACH: 7,
  /** A powered pole or machine this close (m) can feed its socket. */
  LINK: 16,
} as const;

export type CapsuleKind = "parts" | "power" | "both";

export interface CapsuleSite {
  id: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  biome: BiomeId;
  kind: CapsuleKind;
  /** Parts to hand over (none for a power capsule). */
  parts: Cost;
  /** Power its socket takes (kW) for `seconds` in a row (0 for a parts capsule). */
  kw: number;
  seconds: number;
}

type Spot = { x: number; z: number; biome: BiomeId };

/** What the wreck of each biome is short of. */
const PARTS: Record<BiomeId, Cost> = {
  meadow: { steel_beam: 10, circuit: 6 },
  arid: { copper_ingot: 20, cable: 10 },
  tundra: { steel_beam: 12, titanium_ingot: 6 },
  toxic: { polymer: 8, circuit: 10 },
};

/**
 * The capsules of a world, deterministic from its seed (server and clients agree; which are open is the room's
 * state): 10 to 14 wrecks between MIN_RADIUS and MAX_RADIUS, each looked for in one of the four biomes in turn, on
 * dry, fairly level land clear of deposits and trunks and apart from each other. The nearest third ask for parts, the
 * middle third for power, the far ones for both.
 */
export class CapsuleSites {
  readonly list: CapsuleSite[] = [];

  constructor(private readonly world: WorldGen) {
    const rand = mulberry32((world.seed ^ 0xca95e1) >>> 0);
    const count = CAPSULES.MIN_COUNT + Math.floor(rand() * (CAPSULES.SPREAD + 1));
    const spots: Spot[] = [];
    for (let i = 0; i < count; i++) {
      const want = BIOMES[i % BIOMES.length] as BiomeId;
      const found: Spot[] = [];
      for (let turn = 0; turn < 160 && found[0]?.biome !== want; turn++) {
        // Its own slice of the circle first; then anywhere, until the biome it wants turns up.
        const a = (turn < 40 ? (i + rand()) / count : rand()) * Math.PI * 2;
        const d = CAPSULES.MIN_RADIUS + rand() * (CAPSULES.MAX_RADIUS - CAPSULES.MIN_RADIUS);
        const [x, z] = [Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d)];
        if (!this.clear(x, z, spots)) continue;
        const biome = world.biome.at(x, z);
        if (!found.length || biome === want) found[0] = { x, z, biome };
      }
      if (found[0]) spots.push(found[0]);
    }
    const byDistance = spots.map((s) => Math.hypot(s.x, s.z)).sort((a, b) => a - b);
    spots.forEach((s, i) => {
      const rank = byDistance.indexOf(Math.hypot(s.x, s.z)) / spots.length;
      const kind: CapsuleKind = rank < 1 / 3 ? "parts" : rank < 2 / 3 ? "power" : "both";
      const kw = kind === "parts" ? 0 : 60 + 30 * Math.floor(rand() * 5);
      this.list.push({
        ...{ id: i + 1, x: s.x, y: world.height(s.x, s.z), z: s.z, yaw: rand() * Math.PI * 2, biome: s.biome, kind },
        ...{
          parts: kind === "power" ? {} : PARTS[s.biome],
          kw,
          seconds: kind === "parts" ? 0 : 6 + Math.floor(rand() * 5),
        },
      });
    });
  }

  site(id: unknown): CapsuleSite | undefined {
    return this.list.find((c) => c.id === id);
  }

  near(x: number, z: number, radius: number): CapsuleSite[] {
    return this.list.filter((c) => Math.hypot(c.x - x, c.z - z) <= radius);
  }

  private clear(x: number, z: number, taken: Array<{ x: number; z: number }>): boolean {
    const w = this.world;
    const h = w.height(x, z);
    if (h < WORLD.SEA_LEVEL + 1 || w.nearDeposit(x, z, 8)) return false;
    if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < CAPSULES.SPACING)) return false;
    for (let k = 0; k < 4; k++)
      if (Math.abs(w.height(x + Math.cos(k * 1.5708) * 3, z + Math.sin(k * 1.5708) * 3) - h) > 1.2) return false;
    return !treeInTheWay(w, x, z, 2.5);
  }
}
