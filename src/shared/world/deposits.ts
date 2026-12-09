import { WORLD } from "../data/constants";
import { RESOURCE_NODES, type ResourceNodeType } from "../data/resources";
import { mulberry32 } from "../util/math";
import { REGION_SIZE, regionDepositId } from "./ids";
import type { FlatZone, TerrainField } from "./terrain";
import { TOXIC, type ToxicField } from "./toxicity";
import { isUranium } from "./uranium";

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
/** Shares of coal and copper among region deposits (the rest, about 45 %, is ferrite). */
const COAL_SHARE = 0.25;
const COPPER_SHARE = 0.3;
/** Regions this many steps from the spawn's own (the ones around it) always hold coal and copper. */
const NEAR_SPAWN = 1;
/** What the regions around the spawn hold first, in this order (then the usual mix). */
const NEAR_FIRST: ResourceNodeType[] = ["coal", "copper"];

const hash3 = (seed: number, a: number, b: number) => {
  let h = seed ^ Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
};

/** Try to place a deposit: rejects crowded, uneven or underwater spots; levels to the mean height. */
function makeDeposit(
  terrain: TerrainField,
  type: ResourceNodeType,
  id: number,
  x: number,
  z: number,
  rand: () => number,
  existing: ResourceNodeSpawn[],
): ResourceNodeSpawn | null {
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
    const n = makeDeposit(terrain, "ferrite", nodes.length + 1, Math.cos(a) * d, Math.sin(a) * d, rand, nodes);
    if (n) nodes.push(n);
  }
  return toSet(nodes);
}

/**
 * What a region deposit holds, from its own hash (not the region's random stream,
 * so where deposits are does not depend on what they hold).
 */
function depositType(seed: number, id: number, x: number, z: number): ResourceNodeType {
  if (isUranium(x, z, hash3(seed ^ 0x0a7e1d, id, 0x235) / 2 ** 32)) return "uranium";
  const roll = hash3(seed ^ 0x0c0a1d, id, 0x5eed) / 2 ** 32;
  return roll < COAL_SHARE ? "coal" : roll < COAL_SHARE + COPPER_SHARE ? "copper" : "ferrite";
}

/** True for the regions around the one holding the spawn (where the player looks for coal and copper first). */
const nearSpawn = (rx: number, rz: number) => Math.max(Math.abs(rx + 0.5), Math.abs(rz + 0.5)) <= NEAR_SPAWN + 0.5;

/**
 * 0–3 deposits for one region, deterministic from (seed, rx, rz): a mix of
 * ferrite, coal and copper, titanium wherever the air is toxic and, far out, some uranium. The regions
 * around the spawn hold at least a coal and a copper deposit on clean air, the region holding the toxic field's
 * guaranteed pocket a titanium deposit at its center, and the one holding `uranium` (pickUraniumAnchor) a uranium
 * deposit there.
 */
export function buildRegionDeposits(
  seed: number,
  terrain: TerrainField,
  toxic: ToxicField,
  rx: number,
  rz: number,
  uranium: { x: number; z: number },
): DepositSet {
  const rand = mulberry32(hash3(seed, rx, rz));
  const nodes: ResourceNodeSpawn[] = [];
  const near = nearSpawn(rx, rz);
  const roll = Math.floor(rand() * 2.6 + rand() * 1.2);
  const missing = () => (near ? NEAR_FIRST.find((t) => !nodes.some((n) => n.type === t)) : undefined);
  const { x: ax, z: az } = toxic.anchor;
  if (Math.floor(ax / REGION_SIZE) === rx && Math.floor(az / REGION_SIZE) === rz) {
    const n = makeDeposit(terrain, "titanium", regionDepositId(rx, rz, 0), ax, az, rand, nodes);
    if (n) nodes.push(n);
  }
  if (Math.floor(uranium.x / REGION_SIZE) === rx && Math.floor(uranium.z / REGION_SIZE) === rz) {
    const n = makeDeposit(terrain, "uranium", regionDepositId(rx, rz, nodes.length), uranium.x, uranium.z, rand, nodes);
    if (n) nodes.push(n);
  }
  const x0 = rx * REGION_SIZE + REGION_MARGIN;
  const z0 = rz * REGION_SIZE + REGION_MARGIN;
  const span = REGION_SIZE - REGION_MARGIN * 2;
  for (let i = 0; i < 40 && nodes.length < 8 && (nodes.length < roll || missing()); i++) {
    const x = x0 + rand() * span;
    const z = z0 + rand() * span;
    if (Math.abs(x) < SPAWN_ZONE + 25 && Math.abs(z) < SPAWN_ZONE + 25) continue; // starter zone owns that area
    const id = regionDepositId(rx, rz, nodes.length);
    const toxicHere = toxic.at(x, z) > TOXIC.THRESHOLD;
    const type = toxicHere ? "titanium" : (missing() ?? depositType(seed, id, x, z));
    const n = makeDeposit(terrain, type, id, x, z, rand, nodes);
    if (n) nodes.push(n);
  }
  return toSet(nodes);
}
