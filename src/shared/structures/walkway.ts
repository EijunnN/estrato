import {
  isDeck,
  isRail,
  isWall,
  quarterTurn,
  riseOf,
  STRUCTURE,
  type StructureState,
  toWorld,
  worldHalf,
} from "../data/structures";
import { t } from "../i18n/t";

const { GRID, FLOOR } = STRUCTURE;
const HALF = GRID / 2;

type Spot = { x: number; y: number; z: number; rot: number };

/** Why a walkway can't stand on its own. */
export const WALKWAY_ALONE = () => t("rules.walkwayAlone");

/**
 * Where a walkway (8 m along its local Z) may go: straight out from a foundation's edge, on past either end of a ramp
 * (at its foot or its top), along the top of a wall, or on from either end of another walkway. Never on its own.
 */
export function walkwaySpots(list: StructureState[]): Spot[] {
  const out: Spot[] = [];
  const at = (n: StructureState, lx: number, lz: number, y: number, rot: number) => {
    const [x, z] = toWorld(n, lx, lz);
    out.push({ x, y, z, rot: quarterTurn(rot) });
  };
  for (const n of list) {
    if (isRail(n.type)) continue;
    if (isWall(n.type)) at(n, 0, 0, n.y + FLOOR, n.rot + Math.PI / 2);
    else if (isDeck(n.type)) {
      for (const side of [-1, 1]) {
        at(n, side * GRID, 0, n.y, n.rot + Math.PI / 2);
        at(n, 0, side * GRID, n.y, n.rot);
      }
    } else if (riseOf(n.type)) {
      at(n, 0, GRID, n.y + riseOf(n.type), n.rot);
      at(n, 0, -GRID, n.y, n.rot);
    } else if (n.type === "walkway") for (const side of [-1, 1]) at(n, 0, side * GRID, n.y, n.rot);
  }
  return out;
}

/** True if two pieces' footprints overlap (by more than a hair; two walkways only if they truly cross, not at a corner). */
export function footprintsOverlap(a: StructureState, b: StructureState): boolean {
  const [ahx, ahz] = worldHalf(a);
  const [bhx, bhz] = worldHalf(b);
  const ox = ahx + bhx - Math.abs(a.x - b.x);
  const oz = ahz + bhz - Math.abs(a.z - b.z);
  const min = a.type === "walkway" && b.type === "walkway" ? 1.3 : 0.05;
  return ox > min && oz > min;
}

/** True if walkway `w` rests on `base`: on top of a wall, or at a foundation's edge (it goes with them). */
export function walkwayRestsOn(w: StructureState, base: StructureState): boolean {
  if (isWall(base.type)) return Math.abs(w.y - (base.y + FLOOR)) < 0.05 && Math.hypot(w.x - base.x, w.z - base.z) < 0.5;
  if (!isDeck(base.type) || Math.abs(w.y - base.y) > 0.05) return false;
  return [-HALF, HALF].some((lz) => {
    const [x, z] = toWorld(w, 0, lz);
    const [bx, bz] = worldHalf(base);
    return Math.abs(x - base.x) < bx + 0.1 && Math.abs(z - base.z) < bz + 0.1;
  });
}
