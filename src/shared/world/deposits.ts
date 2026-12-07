import { WORLD } from "../data/constants";
import { RESOURCE_NODES, type ResourceNodeType } from "../data/items";
import { mulberry32 } from "../util/math";
import { REGION_SIZE, regionDepositId } from "./ids";
import type { FlatZone, TerrainField } from "./terrain";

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

/** A set of deposits and the leveled zones they impose on the terrain. */
export interface DepositSet {
  nodes: ResourceNodeSpawn[];
  flats: FlatZone[];
}

/** Deposit footprint radius in meters (crust). Extractor machines will sit on it. */
export const depositRadius = (n: Pick<ResourceNodeSpawn, "type" | "scale">) => RESOURCE_NODES[n.type].radius * n.scale;
/** Leveled ring around a deposit so machines and belts have room. */
export const DEPOSIT_PAD_MARGIN = 2.5;
export const DEPOSIT_BLEND = 6;
/** Deposits stay this far from region borders → leveled zones never cross one. */
const REGION_MARGIN = 22;
/** Square around the origin owned by the starter field. */
export const SPAWN_ZONE = 70;

const hash3 = (seed: number, a: number, b: number) => {
  let h = seed ^ Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
};

/** Try to place a deposit: rejects crowded, uneven or underwater spots; levels to the mean height. */
function makeDeposit(
  terrain: TerrainField,
  id: number,
  x: number,
  z: number,
  rand: () => number,
  existing: ResourceNodeSpawn[],
): ResourceNodeSpawn | null {
  const type: ResourceNodeType = "ferrite";
  const scale = 0.85 + rand() * 0.3;
  const pad = RESOURCE_NODES[type].radius * scale + DEPOSIT_PAD_MARGIN;
  for (const n of existing) {
    if (Math.hypot(n.x - x, n.z - z) < pad + depositRadius(n) + DEPOSIT_PAD_MARGIN + DEPOSIT_BLEND) return null;
  }
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  let count = 0;
  for (let ring = 0; ring <= 2; ring++) {
    const rr = (ring / 2) * pad;
    const steps = ring === 0 ? 1 : 8;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const h = terrain.baseHeight(x + Math.cos(a) * rr, z + Math.sin(a) * rr);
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

function toSet(nodes: ResourceNodeSpawn[]): DepositSet {
  const flats = nodes.map((n) => {
    const inner = depositRadius(n) + DEPOSIT_PAD_MARGIN;
    return { x: n.x, z: n.z, y: n.y, inner, outer: inner + DEPOSIT_BLEND };
  });
  return { nodes, flats };
}

/** Guaranteed starter field within sight of spawn (ids 1..n). */
export function buildStarterDeposits(seed: number, terrain: TerrainField): DepositSet {
  const rand = mulberry32(seed ^ 0x51ed270b);
  const nodes: ResourceNodeSpawn[] = [];
  const angle = rand() * Math.PI * 2;
  for (let i = 0; i < 160 && nodes.length < 3; i++) {
    const a = angle + (rand() - 0.5) * 1.6;
    const d = 18 + rand() * 20;
    const n = makeDeposit(terrain, nodes.length + 1, Math.cos(a) * d, Math.sin(a) * d, rand, nodes);
    if (n) nodes.push(n);
  }
  return toSet(nodes);
}

/** 0–3 deposits for one region, deterministic from (seed, rx, rz). */
export function buildRegionDeposits(seed: number, terrain: TerrainField, rx: number, rz: number): DepositSet {
  const rand = mulberry32(hash3(seed, rx, rz));
  const nodes: ResourceNodeSpawn[] = [];
  const target = Math.floor(rand() * 2.6 + rand() * 1.2);
  const x0 = rx * REGION_SIZE + REGION_MARGIN;
  const z0 = rz * REGION_SIZE + REGION_MARGIN;
  const span = REGION_SIZE - REGION_MARGIN * 2;
  for (let i = 0; i < 40 && nodes.length < target; i++) {
    const x = x0 + rand() * span;
    const z = z0 + rand() * span;
    if (Math.abs(x) < SPAWN_ZONE + 25 && Math.abs(z) < SPAWN_ZONE + 25) continue; // starter zone owns that area
    const n = makeDeposit(terrain, regionDepositId(rx, rz, nodes.length), x, z, rand, nodes);
    if (n) nodes.push(n);
  }
  return toSet(nodes);
}
