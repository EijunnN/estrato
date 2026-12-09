import type { ItemId } from "./items";

/**
 * Building pieces snapped together on an 8 m grid: flat foundations, ramps between floors, walls (plain, with a door or
 * glazed) and walkways (a railed catwalk, 8 m long and 2.5 m wide, along its local Z).
 */
export type StructureType = "foundation" | "ramp" | "wall" | "door_wall" | "window_wall" | "walkway";

/**
 * A placed piece as the server keeps it. `y`: top of a foundation's slab, the foot (low end) of a ramp, the bottom of
 * a wall. `rot`: a multiple of π/2 (three.js yaw), so every 8 × 8 piece is square to the world axes; a ramp climbs
 * toward its local +Z, a wall runs along its local X.
 */
export interface StructureState {
  id: number;
  type: StructureType;
  x: number;
  y: number;
  z: number;
  rot: number;
}

export const STRUCTURE = {
  /** Side of a foundation or ramp, and of the grid they snap to (m). */
  GRID: 8,
  /** Slab thickness under a foundation's top (m). */
  SLAB: 1,
  /** How far the footings reach below the slab, to stand on a slope (m). */
  FOOTING: 3,
  /** One floor: a wall's height, two ramps (m). */
  FLOOR: 4,
  /** What one ramp climbs over its 8 m (14°). */
  RISE: 2,
  WALL_THICK: 0.4,
  /** A piece placed on its own (not against another) snaps to this grid (m). */
  FREE_GRID: 2,
  /** A door wall's opening: half its width and its clear height (m). */
  DOOR_HALF: 1.4,
  DOOR_H: 3,
  /** A walkway: width, deck thickness under its top and the height of its rails (m). */
  WALKWAY_W: 2.5,
  WALKWAY_DECK: 0.3,
  RAIL_H: 1.1,
};

const HALF = STRUCTURE.GRID / 2;
/** A floor piece counts as under a point if its top is at most this far above the given level (m). */
export const STEP_UP = 1.5;

export interface StructureDef {
  type: StructureType;
  item: ItemId;
  name: string;
}

export const STRUCTURES: Record<StructureType, StructureDef> = {
  foundation: { type: "foundation", item: "foundation", name: "Cimiento" },
  ramp: { type: "ramp", item: "ramp", name: "Rampa" },
  wall: { type: "wall", item: "wall", name: "Muro" },
  door_wall: { type: "door_wall", item: "door_wall", name: "Muro con puerta" },
  window_wall: { type: "window_wall", item: "window_wall", name: "Muro acristalado" },
  walkway: { type: "walkway", item: "walkway", name: "Pasarela" },
};

/** The piece each building item places (the same id). */
export const STRUCTURE_FOR_ITEM: Partial<Record<ItemId, StructureType>> = {
  foundation: "foundation",
  ramp: "ramp",
  wall: "wall",
  door_wall: "door_wall",
  window_wall: "window_wall",
  walkway: "walkway",
};

/** Walls of every kind: they stand on a foundation's edge or on another wall, 8 × 4 m. */
export const isWall = (t: StructureType) => t === "wall" || t === "door_wall" || t === "window_wall";

export const isStructureType = (x: unknown): x is StructureType =>
  typeof x === "string" && Object.hasOwn(STRUCTURES, x);

/** A multiple of π/2 in [0, 2π): the turns a piece may take. */
export const quarterTurn = (rot: number) => (((Math.round(rot / (Math.PI / 2)) % 4) + 4) % 4) * (Math.PI / 2);

/** A world point in a piece's own axes (as three.js rotation.y turns them). */
export function toLocal(s: Pick<StructureState, "x" | "z" | "rot">, x: number, z: number): [number, number] {
  const c = Math.cos(s.rot);
  const n = Math.sin(s.rot);
  const dx = x - s.x;
  const dz = z - s.z;
  return [dx * c - dz * n, dx * n + dz * c];
}

/** A point in a piece's own axes, in the world. */
export function toWorld(s: Pick<StructureState, "x" | "z" | "rot">, lx: number, lz: number): [number, number] {
  const c = Math.cos(s.rot);
  const n = Math.sin(s.rot);
  return [s.x + lx * c + lz * n, s.z - lx * n + lz * c];
}

/** Height of a floor piece's walking surface at (x, z); null off it (or for a wall). `margin` widens it. */
export function pieceTop(s: StructureState, x: number, z: number, margin = 0): number | null {
  if (isWall(s.type)) return null;
  const [lx, lz] = toLocal(s, x, z);
  const [hx, hz] = pieceHalf(s.type);
  if (Math.abs(lx) > hx + margin || Math.abs(lz) > hz + margin) return null;
  if (s.type === "foundation" || s.type === "walkway") return s.y;
  return s.y + STRUCTURE.RISE * Math.min(1, Math.max(0, (lz + HALF) / STRUCTURE.GRID));
}

/** Bottom and top of what a piece fills (the footings left out: they only reach down to the ground). */
export function pieceSpan(s: StructureState): [number, number] {
  if (s.type === "foundation") return [s.y - STRUCTURE.SLAB, s.y];
  if (s.type === "ramp") return [s.y - 0.5, s.y + STRUCTURE.RISE];
  if (s.type === "walkway") return [s.y - STRUCTURE.WALKWAY_DECK, s.y];
  return [s.y, s.y + STRUCTURE.FLOOR];
}

/** Half sizes of a piece's footprint along its own X and Z. */
export function pieceHalf(type: StructureType): [number, number] {
  if (type === "walkway") return [STRUCTURE.WALKWAY_W / 2, HALF];
  return isWall(type) ? [HALF, STRUCTURE.WALL_THICK / 2] : [HALF, HALF];
}

/** Half sizes of a piece's footprint along the world's X and Z (every piece turns in quarters). */
export function worldHalf(s: Pick<StructureState, "type" | "rot">): [number, number] {
  const [hx, hz] = pieceHalf(s.type);
  return Math.round(s.rot / (Math.PI / 2)) % 2 === 0 ? [hx, hz] : [hz, hx];
}

/** True if a circle (x, z, r) overlaps a piece's footprint. */
export function circleOverPiece(s: StructureState, x: number, z: number, r: number): boolean {
  const [lx, lz] = toLocal(s, x, z);
  const [hx, hz] = pieceHalf(s.type);
  const qx = Math.max(-hx, Math.min(hx, lx));
  const qz = Math.max(-hz, Math.min(hz, lz));
  return Math.hypot(lx - qx, lz - qz) < r;
}

/** Highest walking surface at (x, z): the ground or a foundation / ramp top, ignoring those above `maxY`. */
export function surfaceHeight(
  world: { height(x: number, z: number): number },
  structures: Iterable<StructureState>,
  x: number,
  z: number,
  maxY = Number.POSITIVE_INFINITY,
): number {
  let h = world.height(x, z);
  for (const s of structures) {
    const top = pieceTop(s, x, z);
    if (top !== null && top <= maxY && top > h) h = top;
  }
  return h;
}

/** The foundation or ramp something at (x, z) stands on: the highest whose top is at most STEP_UP above `level`. */
export function floorUnder(structures: Iterable<StructureState>, x: number, z: number, level: number) {
  let best: StructureState | null = null;
  let bestTop = Number.NEGATIVE_INFINITY;
  for (const s of structures) {
    const top = pieceTop(s, x, z);
    if (top !== null && top <= level + STEP_UP && top > bestTop) [best, bestTop] = [s, top];
  }
  return best;
}

/** Where a support or pole at (x, z) stands: the top of the foundation under it (picked by `level`), else undefined. */
export function floorTop(
  structures: Iterable<StructureState>,
  x: number,
  z: number,
  level: number,
): number | undefined {
  const f = floorUnder(structures, x, z, level);
  return f?.type === "foundation" ? f.y : undefined;
}
