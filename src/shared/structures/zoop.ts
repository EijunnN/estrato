import { BUILD_REACH } from "../data/machines";
import {
  isDeck,
  isUpright,
  isWall,
  riseOf,
  STRUCTURE,
  STRUCTURES,
  type StructureState,
  type StructureType,
  toWorld,
} from "../data/structures";
import { t } from "../i18n/t";
import type { Inventory } from "../net/protocol";
import { type Standing, type StructurePlacement, snapStructure } from "../rules/structures";
import type { WorldGen } from "../world/worldgen";

const { GRID, FLOOR } = STRUCTURE;
/** How far a row piece may sit from the one before it: one grid step across, one storey up (and a metre of slack). */
const NEXT = { ACROSS: GRID + 1, UP: FLOOR + 1 };
const apart = (a: Aim, b: Aim) => Math.hypot(a.x - b.x, a.z - b.z) > NEXT.ACROSS || Math.abs(a.y - b.y) > NEXT.UP;

/** At most this many pieces in one row. */
export const ZOOP_MAX = 10;

export interface Aim {
  x: number;
  y: number;
  z: number;
  rot: number;
}

/** A piece of a planned row: where it was aimed and where it snaps (ok, or why not). */
export interface RowPiece {
  aim: Aim;
  at: StructurePlacement;
}

const count = (along: number) => Math.max(1, Math.min(ZOOP_MAX, Math.round(along / GRID) + 1));

/**
 * The aims of a row from its first piece (already snapped: `a`) toward the point aimed at now (`to`): foundations
 * along the dominant world axis, walls along their own length (or stacked up when `up`: the player looks up), ramps
 * chained up their slope or down it. Each next piece is aimed one grid step (8 m) on.
 */
export function rowAims(type: StructureType, a: Aim, to: { x: number; y: number; z: number }, up: boolean): Aim[] {
  const dx = to.x - a.x;
  const dz = to.z - a.z;
  const wall = isWall(type);
  if (isUpright(type) && up) {
    const n = Math.max(1, Math.min(ZOOP_MAX, Math.round((to.y - a.y) / FLOOR) + 1));
    return Array.from({ length: n }, (_, k) => ({ ...a, y: a.y + k * FLOOR + FLOOR / 2 }));
  }
  let ux: number;
  let uz: number;
  if (isDeck(type) || type === "pillar")
    [ux, uz] = Math.abs(dx) >= Math.abs(dz) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dz) || 1];
  else {
    // Walls run along their length (local x), ramps along their slope (local z: uphill), walkways along theirs (z).
    const [ex, ez] = wall ? toWorld(a, 1, 0) : toWorld(a, 0, 1);
    [ux, uz] = [ex - a.x, ez - a.z];
  }
  // Going against the slope chains a ramp downhill.
  const climb = riseOf(type) ? Math.sign(ux * dx + uz * dz) || 1 : 0;
  if (ux * dx + uz * dz < 0) [ux, uz] = [-ux, -uz];
  const n = count(Math.abs(ux * dx + uz * dz));
  const mid = (isUpright(type) ? FLOOR : riseOf(type)) / 2;
  return Array.from({ length: n }, (_, k) => ({
    x: a.x + ux * GRID * k,
    y: a.y + k * riseOf(type) * climb + mid,
    z: a.z + uz * GRID * k,
    rot: a.rot,
  }));
}

export interface RowQuery {
  type: StructureType;
  aims: Aim[];
  /** The player: some piece of the row must be within reach (they walk along it); each piece is reached from the one before. */
  from: { x: number; z: number };
  structures: Iterable<StructureState>;
  machines: Iterable<Standing>;
  felled?: (treeId: number) => boolean;
  inventory: Inventory;
}

/**
 * Snap a row piece by piece, the same on client and server: each piece against the pieces before it, paid from the
 * stock, and touching the one before it (so a forged row cannot scatter pieces up to the build reach apart). `ok` counts the leading pieces that can go; after the first that cannot (blocked, or no material left), the
 * rest of the row cannot either.
 */
export function planRow(world: WorldGen, q: RowQuery): { pieces: RowPiece[]; ok: number } {
  const placed: StructureState[] = [...q.structures];
  const machines = [...q.machines]; // read once per piece (a Map iterator would be spent after the first)
  const stock = q.inventory[STRUCTURES[q.type].item] ?? 0;
  const pieces: RowPiece[] = [];
  const reach = (a: Aim) => Math.hypot(a.x - q.from.x, a.z - q.from.z) <= BUILD_REACH + GRID / 2;
  let from: { x: number; z: number } = q.aims.some(reach) ? (q.aims[0] ?? q.from) : q.from;
  let prev: Aim | null = null;
  let ok = 0;
  let broken: string | null = null;
  for (const aim of q.aims.slice(0, ZOOP_MAX)) {
    const at = snapStructure(world, {
      type: q.type,
      ...aim,
      from,
      structures: placed,
      machines,
      felled: q.felled,
    });
    const loose = at.ok && prev !== null && apart(at, prev);
    const why: string | null =
      broken ?? (!at.ok ? at.reason : loose ? t("build.rowNotContiguous") : ok >= stock ? t("build.noMaterial") : null);
    if (why) {
      broken ??= why;
      pieces.push({ aim, at: { ...at, ok: false, reason: why } });
      continue;
    }
    pieces.push({ aim, at });
    placed.push({ id: -1 - ok, type: q.type, x: at.x, y: at.y, z: at.z, rot: at.rot });
    from = at;
    prev = at;
    ok++;
  }
  return { pieces, ok };
}
