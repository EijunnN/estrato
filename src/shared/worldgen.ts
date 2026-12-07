import { WORLD } from "./constants";
import { RESOURCE_NODES, type ResourceNodeType } from "./items";
import { mulberry32 } from "./math";
import { applyFlat, TerrainField, type FlatZone } from "./terrain";
import { Biomes, generateVegetationChunk, type VegetationChunk } from "./vegetation";
import { branchId, decodeKey, regionDepositId, REGION_SIZE, VEG_CHUNK, vegChunkKey } from "./ids";
export { REGION_SIZE, VEG_CHUNK } from "./ids";

export interface ResourceNodeSpawn {
  id: number;
  type: ResourceNodeType;
  x: number;
  /** Deposit surface level (terrain is leveled to this around the node). */
  y: number;
  z: number;
  rotY: number;
  scale: number;
  /** Shape variation seed for procedural mesh. */
  variant: number;
}

/** Deposit footprint radius in meters (crust). Extractor machines will sit on it. */
export const depositRadius = (n: Pick<ResourceNodeSpawn, "type" | "scale">) => RESOURCE_NODES[n.type].radius * n.scale;
/** Leveled ring around a deposit so machines and belts have room. */
export const DEPOSIT_PAD_MARGIN = 2.5;
export const DEPOSIT_BLEND = 6;

const REGION_MARGIN = 22; // deposits stay this far from region borders → leveled zones never cross one
const SPAWN_ZONE = 70;

const hash3 = (seed: number, a: number, b: number) => {
  let h = seed ^ Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
};

/** Small LRU on top of Map insertion order. */
class Cache<V> {
  private map = new Map<number, V>();
  constructor(private readonly cap: number) {}
  get(k: number, make: () => V): V {
    let v = this.map.get(k);
    if (v !== undefined) {
      this.map.delete(k);
      this.map.set(k, v);
      return v;
    }
    v = make();
    this.map.set(k, v);
    if (this.map.size > this.cap) this.map.delete(this.map.keys().next().value!);
    return v;
  }
}

/**
 * The infinite, deterministic world. Shared by server and client: any coordinate
 * can be generated on demand from the seed; nothing has to be pre-built or sent.
 */
export class WorldGen {
  readonly terrain: TerrainField;
  readonly biomes: Biomes;
  private readonly regions = new Cache<{ nodes: ResourceNodeSpawn[]; flats: FlatZone[] }>(2048);
  private readonly vegetation = new Cache<VegetationChunk>(1024);
  private readonly starter: { nodes: ResourceNodeSpawn[]; flats: FlatZone[] };

  constructor(readonly seed: number) {
    this.terrain = new TerrainField(seed);
    this.biomes = new Biomes(seed);
    this.starter = this.buildStarter();
  }

  // ------------------------------------------------------------ height
  height(x: number, z: number): number {
    const h = this.terrain.baseHeight(x, z);
    const zones = Math.abs(x) < SPAWN_ZONE && Math.abs(z) < SPAWN_ZONE ? this.starter.flats : this.region(Math.floor(x / REGION_SIZE), Math.floor(z / REGION_SIZE)).flats;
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

  // ------------------------------------------------------------ deposits
  /** All deposits whose center is within `radius` of (x, z). */
  depositsNear(x: number, z: number, radius: number, out: ResourceNodeSpawn[] = []): ResourceNodeSpawn[] {
    out.length = 0;
    const r2 = radius * radius;
    const push = (n: ResourceNodeSpawn) => {
      if ((n.x - x) ** 2 + (n.z - z) ** 2 <= r2) out.push(n);
    };
    if (Math.abs(x) < SPAWN_ZONE + radius && Math.abs(z) < SPAWN_ZONE + radius) this.starter.nodes.forEach(push);
    const r0x = Math.floor((x - radius) / REGION_SIZE), r1x = Math.floor((x + radius) / REGION_SIZE);
    const r0z = Math.floor((z - radius) / REGION_SIZE), r1z = Math.floor((z + radius) / REGION_SIZE);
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
    const zones = Math.abs(x) < SPAWN_ZONE + 20 && Math.abs(z) < SPAWN_ZONE + 20 ? [...this.starter.flats, ...this.region(Math.floor(x / REGION_SIZE), Math.floor(z / REGION_SIZE)).flats] : this.region(Math.floor(x / REGION_SIZE), Math.floor(z / REGION_SIZE)).flats;
    for (const f of zones) if (Math.hypot(f.x - x, f.z - z) < f.inner + margin) return true;
    return false;
  }

  // ------------------------------------------------------------ internals
  private region(rx: number, rz: number) {
    return this.regions.get(rx * 65536 + rz, () => this.buildRegion(rx, rz));
  }

  private makeDeposit(id: number, x: number, z: number, rand: () => number, existing: ResourceNodeSpawn[]): ResourceNodeSpawn | null {
    const type: ResourceNodeType = "ferrite";
    const scale = 0.85 + rand() * 0.3;
    const r = RESOURCE_NODES[type].radius * scale;
    const pad = r + DEPOSIT_PAD_MARGIN;
    for (const n of existing) if (Math.hypot(n.x - x, n.z - z) < pad + depositRadius(n) + DEPOSIT_PAD_MARGIN + DEPOSIT_BLEND) return null;
    // Sample the footprint: reject steep/uneven/underwater spots, level to the mean.
    let min = Infinity, max = -Infinity, sum = 0, count = 0;
    for (let ring = 0; ring <= 2; ring++) {
      const rr = (ring / 2) * pad;
      const steps = ring === 0 ? 1 : 8;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const h = this.terrain.baseHeight(x + Math.cos(a) * rr, z + Math.sin(a) * rr);
        min = Math.min(min, h);
        max = Math.max(max, h);
        sum += h;
        count++;
      }
    }
    const y = sum / count;
    if (max - min > 2.2 || y < WORLD.SEA_LEVEL + 0.8) return null;
    return { id, type, x, y, z, rotY: rand() * Math.PI * 2, scale, variant: Math.floor(rand() * 1e9) };
  }

  private toFlats(nodes: ResourceNodeSpawn[]): FlatZone[] {
    return nodes.map((n) => {
      const inner = depositRadius(n) + DEPOSIT_PAD_MARGIN;
      return { x: n.x, z: n.z, y: n.y, inner, outer: inner + DEPOSIT_BLEND };
    });
  }

  /** Guaranteed starter field within sight of spawn. */
  private buildStarter() {
    const rand = mulberry32(this.seed ^ 0x51ed270b);
    const nodes: ResourceNodeSpawn[] = [];
    const angle = rand() * Math.PI * 2;
    for (let i = 0; i < 160 && nodes.length < 3; i++) {
      const a = angle + (rand() - 0.5) * 1.6;
      const d = 18 + rand() * 20;
      const n = this.makeDeposit(nodes.length + 1, Math.cos(a) * d, Math.sin(a) * d, rand, nodes);
      if (n) nodes.push(n);
    }
    return { nodes, flats: this.toFlats(nodes) };
  }

  private buildRegion(rx: number, rz: number) {
    const rand = mulberry32(hash3(this.seed, rx, rz));
    const nodes: ResourceNodeSpawn[] = [];
    // 0–3 deposits per region, sometimes a small cluster.
    const target = Math.floor(rand() * 2.6 + rand() * 1.2);
    const x0 = rx * REGION_SIZE + REGION_MARGIN;
    const z0 = rz * REGION_SIZE + REGION_MARGIN;
    const span = REGION_SIZE - REGION_MARGIN * 2;
    for (let i = 0; i < 40 && nodes.length < target; i++) {
      const x = x0 + rand() * span;
      const z = z0 + rand() * span;
      if (Math.abs(x) < SPAWN_ZONE + 25 && Math.abs(z) < SPAWN_ZONE + 25) continue; // starter zone owns that area
      const n = this.makeDeposit(regionDepositId(rx, rz, nodes.length), x, z, rand, nodes);
      if (n) nodes.push(n);
    }
    return { nodes, flats: this.toFlats(nodes) };
  }
}
