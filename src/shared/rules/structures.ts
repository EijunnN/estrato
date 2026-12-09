import { WORLD } from "../data/constants";
import { BUILD_REACH, MACHINES, type MachineType } from "../data/machines";
import {
  circleOverPiece,
  isWall,
  pieceSpan,
  pieceTop,
  quarterTurn,
  STRUCTURE,
  type StructureState,
  type StructureType,
  toLocal,
  toWorld,
} from "../data/structures";
import { footprintsOverlap, WALKWAY_ALONE, walkwayRestsOn, walkwaySpots } from "../structures/walkway";
import { treeInTheWay } from "../world/vegetation";
import { depositRadius, type WorldGen } from "../world/worldgen";
import type { Heightfield } from "./beltCurve";

const { GRID, FLOOR, RISE, SLAB, FOOTING, FREE_GRID } = STRUCTURE;
const HALF = GRID / 2;

/** A machine as structures see it: where it stands and how far it reaches. */
export interface Standing {
  type: MachineType;
  x: number;
  z: number;
  y?: number;
}

/** True if a standing machine fills part of what piece `s` would fill. */
export function machineInPiece(s: StructureState, m: Standing, groundY: number): boolean {
  const [lo, hi] = pieceSpan(s);
  const y = m.y ?? groundY;
  return (
    circleOverPiece(s, m.x, m.z, MACHINES[m.type].radius * 0.9) && y < hi - 0.05 && y + MACHINES[m.type].height > lo
  );
}

/** True if a machine stands on top of foundation `s` (it would float if `s` went). */
export const machineOnTop = (s: StructureState, m: Standing) =>
  s.type === "foundation" && m.y !== undefined && Math.abs(m.y - s.y) < 0.05 && pieceTop(s, m.x, m.z, 0.5) !== null;

export interface StructureQuery {
  type: StructureType;
  /** The point aimed at (on the ground, a floor or a wall). */
  x: number;
  y: number;
  z: number;
  rot: number;
  from: { x: number; z: number };
  structures: Iterable<StructureState>;
  machines: Iterable<Standing>;
  felled?: (treeId: number) => boolean;
}

export type StructurePlacement =
  | { ok: true; x: number; y: number; z: number; rot: number }
  | { ok: false; x: number; y: number; z: number; rot: number; reason: string };

type Spot = { x: number; y: number; z: number; rot: number };

/** True if a new piece would fill space an existing one already fills. */
function taken(spot: Spot, type: StructureType, list: StructureState[]): boolean {
  const s = { id: 0, type, ...spot };
  const [lo, hi] = pieceSpan(s);
  for (const o of list) {
    if (isWall(o.type) !== isWall(type)) continue; // walls stand on floor edges
    const [olo, ohi] = pieceSpan(o);
    if (lo >= ohi - 0.05 || hi <= olo + 0.05) continue;
    const near = Math.abs(o.x - s.x) < 0.5 && Math.abs(o.z - s.z) < 0.5;
    if (!isWall(type) && footprintsOverlap(o, s)) return true;
    if (isWall(type) && near && Math.abs(Math.sin(o.rot - s.rot)) < 0.5) return true;
  }
  return false;
}

/** Where a floor piece may go against its neighbors: beside a foundation or ramp, or on top of a wall. */
function floorSpots(type: StructureType, rot: number, list: StructureState[]): Spot[] {
  const out: Spot[] = [];
  for (const n of list) {
    if (n.type === "walkway") continue; // floors do not snap to walkways
    if (isWall(n.type)) {
      for (const side of [-HALF, HALF]) {
        const [x, z] = toWorld(n, 0, side);
        out.push({ x, z, y: n.y + FLOOR, rot: type === "ramp" ? rot : n.rot });
      }
      continue;
    }
    for (const [dx, dz] of [
      [GRID, 0],
      [-GRID, 0],
      [0, GRID],
      [0, -GRID],
    ] as const) {
      const [x, z] = toWorld(n, dx, dz);
      const [ex, ez] = toWorld(n, dx / 2, dz / 2);
      const edge = pieceTop(n, ex, ez, 0.01) ?? n.y;
      if (type === "foundation") {
        out.push({ x, z, y: edge, rot: n.rot });
        continue;
      }
      // The new ramp meets the neighbor's surface at their shared edge: it climbs away from it or comes down to it.
      const lz = toLocal({ x, z, rot }, ex, ez)[1];
      const y = Math.abs(lz) < 1 ? edge : edge - RISE * ((lz + HALF) / GRID);
      out.push({ x, z, y, rot });
    }
  }
  return out;
}

/** Where a wall may go: on any edge of a foundation, or on top of another wall. */
function wallSpots(list: StructureState[]): Spot[] {
  const out: Spot[] = [];
  for (const n of list) {
    if (isWall(n.type)) out.push({ x: n.x, y: n.y + FLOOR, z: n.z, rot: n.rot });
    if (n.type !== "foundation") continue;
    for (const [lx, lz, turn] of [
      [HALF, 0, 1],
      [-HALF, 0, 1],
      [0, HALF, 0],
      [0, -HALF, 0],
    ] as const) {
      const [x, z] = toWorld(n, lx, lz);
      out.push({ x, y: n.y, z, rot: quarterTurn(n.rot + (turn * Math.PI) / 2) });
    }
  }
  return out;
}

/** A floor piece on its own: on the free grid, its top just over the highest ground (or water) under it. */
function freeSpot(world: Heightfield, type: StructureType, q: StructureQuery, rot: number): Spot | string {
  const x = Math.round(q.x / FREE_GRID) * FREE_GRID;
  const z = Math.round(q.z / FREE_GRID) * FREE_GRID;
  const ground = (lx: number, lz: number) => {
    const [px, pz] = toWorld({ x, z, rot }, lx, lz);
    return Math.max(world.height(px, pz), WORLD.SEA_LEVEL);
  };
  const samples = [-HALF, 0, HALF].flatMap((lx) => [-HALF, 0, HALF].map((lz) => ground(lx, lz)));
  const lo = Math.min(...samples);
  if (type === "ramp") {
    const y = Math.round(ground(0, -HALF) * 4) / 4;
    return lo < y - FOOTING - SLAB ? "Terreno demasiado inclinado" : { x, y, z, rot };
  }
  const y = Math.round((Math.max(...samples) + 0.25) * 4) / 4;
  return lo < y - SLAB - FOOTING ? "Terreno demasiado inclinado" : { x, y, z, rot };
}

/**
 * Where a piece goes for what the player aims at, the same on client and server. Foundations and ramps snap onto the
 * 8 m grid of a neighbor near the aim (flush with its surface; a ramp climbs 2 m from it or comes down to it, so ramps
 * chain), or onto the top of a wall (the next floor, 4 m up); else they sit on the free 2 m grid on the ground.
 * Walls snap onto a foundation's edge or onto another wall.
 */
export function snapStructure(world: WorldGen, q: StructureQuery): StructurePlacement {
  const rot = quarterTurn(q.rot);
  const list = [...q.structures].filter((s) => Math.hypot(s.x - q.x, s.z - q.z) < GRID * 2.5);
  const wall = isWall(q.type);
  const spots = wall ? wallSpots(list) : q.type === "walkway" ? walkwaySpots(list) : floorSpots(q.type, rot, list);
  const mid = (s: Spot) => s.y + (wall ? FLOOR / 2 : q.type === "ramp" ? RISE / 2 : 0);
  let best: Spot | null = null;
  let score = Number.POSITIVE_INFINITY;
  for (const s of spots) {
    const flat = Math.hypot(s.x - q.x, s.z - q.z);
    const k = flat + Math.abs(q.y - mid(s)) * 0.75;
    if (flat < GRID * 0.75 && k < score && !taken(s, q.type, list)) [best, score] = [s, k];
  }
  const solo = q.type === "walkway" ? WALKWAY_ALONE : freeSpot(world, q.type, q, rot);
  const spot = best ?? (wall ? "Los muros van sobre el borde de un cimiento" : solo);
  if (typeof spot === "string") return { ok: false, x: q.x, y: q.y, z: q.z, rot, reason: spot };
  const mm = (v: number) => Math.round(v * 1000) / 1000; // no rounding drift as pieces chain on
  const at = { x: mm(spot.x), y: mm(spot.y), z: mm(spot.z), rot: spot.rot };
  const fail = (reason: string): StructurePlacement => ({ ok: false, ...at, reason });
  if (Math.hypot(at.x - q.from.x, at.z - q.from.z) > BUILD_REACH + HALF) return fail("Demasiado lejos");
  if (taken(at, q.type, list)) return fail("Ya hay una pieza ahí");
  const piece = { id: 0, type: q.type, ...at };
  for (const m of q.machines)
    if (machineInPiece(piece, m, world.height(m.x, m.z))) return fail("Hay una máquina en medio");
  if (!wall && q.type !== "walkway") {
    for (const d of world.depositsNear(at.x, at.z, GRID * 1.5))
      if (circleOverPiece(piece, d.x, d.z, depositRadius(d))) return fail("Encima de un yacimiento");
    const quarters = [-2, 2].flatMap((lx) => [-2, 2].map((lz) => toWorld(at, lx, lz)));
    if (quarters.some(([px, pz]) => treeInTheWay(world, px, pz, 2.9, q.felled))) return fail("Hay un árbol en medio");
  }
  return { ok: true, ...at };
}

/** True if `top` rests on `base`: a wall on a foundation's edge or on a wall, a floor on a wall's top. */
export function restsOn(top: StructureState, base: StructureState): boolean {
  if (top.id === base.id) return false;
  if (top.type === "walkway") return walkwayRestsOn(top, base);
  if (base.type === "foundation")
    return isWall(top.type) && Math.abs(top.y - base.y) < 0.05 && pieceTop(base, top.x, top.z, 0.1) !== null;
  if (!isWall(base.type) || Math.abs(top.y - (base.y + FLOOR)) > 0.05) return false;
  if (isWall(top.type)) return Math.hypot(top.x - base.x, top.z - base.z) < 0.5;
  return circleOverPiece(top, base.x, base.z, 0.1);
}
