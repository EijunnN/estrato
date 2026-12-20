import { WORLD } from "../data/constants";
import { BUILD_REACH, MACHINES, type MachineType } from "../data/machines";
import {
  circleOverPiece,
  isDeck,
  isUpright,
  isWall,
  pieceSpan,
  pieceTop,
  quarterTurn,
  riseOf,
  STRUCTURE,
  type StructureState,
  type StructureType,
  toWorld,
} from "../data/structures";
import { obstructsRoad, pieceBlocks } from "../freight/corridor";
import { ANCHOR, holdable } from "../gravity/levitation";
import { t } from "../i18n/t";
import { neighborSpots } from "../structures/spots";
import { stairContact } from "../structures/stairs";
import { footprintsOverlap, walkwayRestsOn } from "../structures/walkway";
import { treeInTheWay } from "../world/vegetation";
import { depositRadius, type WorldGen } from "../world/worldgen";
import type { Heightfield } from "./beltCurve";

const { GRID, FLOOR, SLAB, FOOTING, FREE_GRID } = STRUCTURE;
const HALF = GRID / 2;

/** A machine as structures see it: where it stands and how far it reaches. */
export interface Standing {
  type: MachineType;
  x: number;
  z: number;
  y?: number;
  id?: number;
  working?: boolean;
  road?: { to: number };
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
  isDeck(s.type) && m.y !== undefined && Math.abs(m.y - s.y) < 0.05 && pieceTop(s, m.x, m.z, 0.5) !== null;

export interface StructureQuery {
  /** Whole modules must stay on their lattice. Symmetric decks may match a differently rotated deck. */
  exact?: boolean;
  stairDown?: boolean;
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
    const stairPost = (type === "stairs" && o.type === "pillar") || (type === "pillar" && o.type === "stairs");
    if (!stairPost && isUpright(o.type) !== isUpright(type)) continue; // walls stand on floor edges
    const [olo, ohi] = pieceSpan(o);
    if (lo >= ohi - 0.05 || hi <= olo + 0.05) continue;
    const near = Math.abs(o.x - s.x) < 0.5 && Math.abs(o.z - s.z) < 0.5;
    if (type === "pillar" || o.type === "pillar") {
      if ((stairPost || type === o.type) && footprintsOverlap(o, s)) return true;
      continue;
    }
    if (!isWall(type) && footprintsOverlap(o, s)) return true;
    if (isWall(type) && near && Math.abs(Math.sin(o.rot - s.rot)) < 0.5) return true;
  }
  return false;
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
  if (type === "grav_foundation") return { x, y: Math.round(Math.max(...samples)) + ANCHOR.ALTITUDE, z, rot }; // it floats
  if (type === "ramp") {
    const y = Math.round(ground(0, -HALF) * 4) / 4;
    return lo < y - FOOTING - SLAB ? t("rules.slopeTooSteep") : { x, y, z, rot };
  }
  const y = Math.round((Math.max(...samples) + 0.25) * 4) / 4;
  return lo < y - SLAB - FOOTING ? t("rules.slopeTooSteep") : { x, y, z, rot };
}

/**
 * Where a piece goes for what the player aims at, the same on client and server. Foundations and ramps snap onto the
 * 8 m grid of a neighbor near the aim (flush with its surface; a ramp climbs 2 m from it or comes down to it, so ramps
 * chain), or onto the top of a wall (the next floor, 4 m up); else they sit on the free 2 m grid on the ground.
 * Walls snap onto a foundation's edge or onto another wall.
 */
export function snapStructure(world: WorldGen, q: StructureQuery): StructurePlacement {
  const rot = quarterTurn(q.rot);
  const all = [...q.structures];
  const machines = [...q.machines];
  const list = all.filter((s) => Math.hypot(s.x - q.x, s.z - q.z) < GRID * 2.5);
  const wall = isWall(q.type);
  const spots = neighborSpots(q.type, rot, list, q.stairDown, q.exact ? undefined : q.y);
  const mid = (s: Spot) => {
    if (q.type === "stairs" && q.stairDown !== undefined) return s.y + (q.stairDown ? FLOOR : 0);
    return s.y + (isUpright(q.type) ? FLOOR : riseOf(q.type)) / 2;
  };
  let best: Spot | null = null;
  let score = Number.POSITIVE_INFINITY;
  for (const s of spots) {
    const flat = Math.hypot(s.x - q.x, s.z - q.z);
    // In a finished hall several floor edges can feed the same stair bay. R selects the uphill direction.
    if (q.exact) {
      if (flat > 0.001 || (q.type === "stairs" && Math.abs(q.y - s.y) > 0.01)) continue;
      if (!isDeck(q.type) && Math.abs(Math.sin((s.rot - rot) / (wall ? 1 : 2))) > 0.01) continue;
    }
    const turn = q.type === "stairs" ? 0.1 * (1 - Math.cos(rot - s.rot)) : 0;
    const k = flat + Math.abs(q.y - (q.exact ? s.y : mid(s))) * 0.75 + turn;
    if (flat < GRID * 0.75 && k < score && !taken(s, q.type, list)) [best, score] = [s, k];
  }
  const solo = () => {
    if (q.type === "walkway") return t("rules.walkwayAlone");
    if (q.type === "stairs") return t("rules.stairsNeedEdge");
    if (q.type === "pillar") return t("rules.pillarNeedEdge");
    return freeSpot(world, q.type, q, rot);
  };
  const spot = best ?? (wall ? t("rules.wallsOnEdge") : solo());
  if (typeof spot === "string") return { ok: false, x: q.x, y: q.y, z: q.z, rot, reason: spot };
  const mm = (v: number) => Math.round(v * 1000) / 1000; // no rounding drift as pieces chain on
  const at = { x: mm(spot.x), y: mm(spot.y), z: mm(spot.z), rot: spot.rot };
  const fail = (reason: string): StructurePlacement => ({ ok: false, ...at, reason });
  if (Math.hypot(at.x - q.from.x, at.z - q.from.z) > BUILD_REACH + HALF) return fail(t("rules.tooFar"));
  if (taken(at, q.type, list)) return fail(t("rules.pieceThere"));
  const piece = { id: 0, type: q.type, ...at };
  if (obstructsRoad(machines, world, (r) => pieceBlocks(r, piece))) return fail(t("industry.atlasBlocked"));
  for (const m of machines) if (machineInPiece(piece, m, world.height(m.x, m.z))) return fail(t("rules.machineInWay"));
  const anchors = machines.map((m, i) => ({ ...m, id: m.id ?? i }));
  if (q.type === "grav_foundation" && !holdable(at, all, anchors)) return fail(t("build.noAnchor"));
  const aloft = q.type === "grav_foundation" && at.y - SLAB > world.height(at.x, at.z) + 8; // over the trees
  if (!isUpright(q.type) && q.type !== "walkway" && !aloft) {
    for (const d of world.depositsNear(at.x, at.z, GRID * 1.5))
      if (circleOverPiece(piece, d.x, d.z, depositRadius(d))) return fail(t("rules.onDeposit"));
    const quarters = [-2, 2].flatMap((lx) => [-2, 2].map((lz) => toWorld(at, lx, lz)));
    if (quarters.some(([px, pz]) => treeInTheWay(world, px, pz, 2.9, q.felled))) return fail(t("rules.treeInWay"));
  }
  return { ok: true, ...at };
}

/** True if `top` rests on `base`: a wall on a foundation's edge or on a wall, a floor on a wall's top. */
export function restsOn(top: StructureState, base: StructureState): boolean {
  if (top.id === base.id) return false;
  if (top.type === "walkway") return walkwayRestsOn(top, base);
  if (top.type === "stairs") return stairContact(top, base);
  if (isDeck(base.type))
    return isUpright(top.type) && Math.abs(top.y - base.y) < 0.05 && pieceTop(base, top.x, top.z, 0.1) !== null;
  if (!isUpright(base.type) || Math.abs(top.y - (base.y + FLOOR)) > 0.05) return false;
  if (isUpright(top.type))
    return (base.type === "pillar") === (top.type === "pillar") && Math.hypot(top.x - base.x, top.z - base.z) < 0.5;
  return circleOverPiece(top, base.x, base.z, 0.1);
}
