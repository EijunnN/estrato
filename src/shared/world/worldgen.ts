import { Anomalies } from "../gravity/anomalies";
import { CoreSites } from "../overclock/coreSites";
import { LruCache } from "../util/lruCache";
import { BiomeField, type BiomeWeights } from "./biomes/biomeField";
import {
  buildRegionDeposits,
  buildStarterDeposits,
  type DepositSet,
  type ResourceNodeSpawn,
  SPAWN_ZONE,
} from "./deposits";
import { decodeKey, REGION_SIZE, vegChunkKey } from "./ids";
import { applyFlat, TerrainField } from "./terrain";
import { ToxicField } from "./toxicity";
import { pickUraniumAnchor } from "./uranium";
import { Biomes, generateVegetationChunk, type VegetationChunk } from "./vegetation";

export { BIOME, BIOME_NAMES, BIOMES, type BiomeId, type BiomeWeights } from "./biomes/biomeField";
export {
  DEPOSIT_BLEND,
  DEPOSIT_PAD_MARGIN,
  depositRadius,
  type ResourceNodeSpawn,
} from "./deposits";
export { REGION_SIZE, VEG_CHUNK } from "./ids";
export { TOXIC } from "./toxicity";

/**
 * The infinite, deterministic world. Shared by server and client: any coordinate
 * can be generated on demand from the seed; nothing has to be pre-built or sent.
 */
export class WorldGen {
  readonly terrain: TerrainField;
  readonly biomes: Biomes;
  readonly toxic: ToxicField;
  /** Meadow, arid, tundra and toxic land (biomes/biomeField.ts). */
  readonly biome: BiomeField;
  /** Where the Stratic Cores float (overclock/coreSites.ts). */
  readonly cores: CoreSites;
  /** Gravity anomalies: floating rock over zones of low gravity (gravity/anomalies.ts). */
  readonly anomalies: Anomalies;
  /** Where the world's guaranteed uranium deposit sits (uranium.ts). */
  readonly uranium: { x: number; z: number };
  private readonly regions = new LruCache<DepositSet>(2048);
  private readonly vegetation = new LruCache<VegetationChunk>(1024);
  private readonly starter: DepositSet;

  constructor(readonly seed: number) {
    this.terrain = new TerrainField(seed);
    this.biomes = new Biomes(seed);
    this.toxic = new ToxicField(seed, this.terrain);
    this.biome = new BiomeField(seed, this.terrain, this.toxic);
    this.uranium = pickUraniumAnchor(seed, this.terrain, this.toxic);
    this.starter = buildStarterDeposits(seed, this.terrain);
    this.cores = new CoreSites(this);
    this.anomalies = new Anomalies(this);
  }

  // ------------------------------------------------------------ height
  height(x: number, z: number): number {
    const h = this.terrain.baseHeight(x, z);
    const zones =
      Math.abs(x) < SPAWN_ZONE && Math.abs(z) < SPAWN_ZONE
        ? this.starter.flats
        : this.region(Math.floor(x / REGION_SIZE), Math.floor(z / REGION_SIZE)).flats;
    for (const f of zones) {
      const v = applyFlat(f, x, z, h);
      if (!Number.isNaN(v)) return v;
    }
    return h;
  }

  normal(x: number, z: number, out: number[] = [0, 1, 0], e = 0.5): number[] {
    const hx = this.height(x + e, z) - this.height(x - e, z);
    const hz = this.height(x, z + e) - this.height(x, z - e);
    const len = Math.hypot(hx, 2 * e, hz);
    out[0] = -hx / len;
    out[1] = (2 * e) / len;
    out[2] = -hz / len;
    return out;
  }

  /** How toxic the air is at (x, z), 0..1 (harmful over TOXIC.THRESHOLD; always 0 near the spawn). */
  toxicity(x: number, z: number): number {
    return this.toxic.at(x, z);
  }

  /** How much of each biome (meadow, arid, tundra, toxic) lies at (x, z); weights sum to 1. */
  biomeWeights(x: number, z: number, out?: BiomeWeights): BiomeWeights {
    return this.biome.weights(x, z, out);
  }

  // ------------------------------------------------------------ deposits
  /** All deposits whose center is within `radius` of (x, z). */
  depositsNear(x: number, z: number, radius: number, out: ResourceNodeSpawn[] = []): ResourceNodeSpawn[] {
    out.length = 0;
    const r2 = radius * radius;
    const push = (n: ResourceNodeSpawn) => {
      if ((n.x - x) ** 2 + (n.z - z) ** 2 <= r2) out.push(n);
    };
    if (Math.abs(x) < SPAWN_ZONE + radius && Math.abs(z) < SPAWN_ZONE + radius) this.starter.nodes.forEach(push);
    const r0x = Math.floor((x - radius) / REGION_SIZE),
      r1x = Math.floor((x + radius) / REGION_SIZE);
    const r0z = Math.floor((z - radius) / REGION_SIZE),
      r1z = Math.floor((z + radius) / REGION_SIZE);
    for (let rx = r0x; rx <= r1x; rx++) for (let rz = r0z; rz <= r1z; rz++) this.region(rx, rz).nodes.forEach(push);
    return out;
  }

  deposit(id: number): ResourceNodeSpawn | undefined {
    if (id < 1e6) return this.starter.nodes.find((n) => n.id === id);
    const k = Math.floor((id - 1e6) / 8);
    const [rx, rz] = decodeKey(k);
    return this.region(rx, rz).nodes.find((n) => n.id === id);
  }

  // ------------------------------------------------------------ vegetation
  vegetationChunk(cx: number, cz: number): VegetationChunk {
    return this.vegetation.get(vegChunkKey(cx, cz), () => generateVegetationChunk(this, cx, cz));
  }

  branch(id: number) {
    const key = Math.floor((id - 1) / 64);
    const [cx, cz] = decodeKey(key);
    return this.vegetationChunk(cx, cz).branches.find((b) => b.id === id);
  }

  /** True if (x, z) lies on or near a deposit pad (keep clear of trees/props). */
  nearDeposit(x: number, z: number, margin: number): boolean {
    const zones =
      Math.abs(x) < SPAWN_ZONE + 20 && Math.abs(z) < SPAWN_ZONE + 20
        ? [...this.starter.flats, ...this.region(Math.floor(x / REGION_SIZE), Math.floor(z / REGION_SIZE)).flats]
        : this.region(Math.floor(x / REGION_SIZE), Math.floor(z / REGION_SIZE)).flats;
    for (const f of zones) if (Math.hypot(f.x - x, f.z - z) < f.inner + margin) return true;
    return false;
  }

  // ------------------------------------------------------------ internals
  private region(rx: number, rz: number): DepositSet {
    return this.regions.get(rx * 65536 + rz, () =>
      buildRegionDeposits(this.seed, this.terrain, this.toxic, rx, rz, this.uranium),
    );
  }
}
