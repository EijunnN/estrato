import { isRoof, isUpright, pieceHalf, STRUCTURE, type StructureState } from "../../shared/data/structures";
import type { CylinderCollider } from "../world/physics/Colliders";

const { SLAB, FOOTING, RISE, FLOOR, DOOR_HALF, DOOR_H, WALKWAY_W, RAIL_H } = STRUCTURE;
const WALL_HZ = STRUCTURE.WALL_THICK / 2;

/** An upright box of half sizes (hx, hz) centered at the piece's local (lx, lz), turned with the piece. */
function box(s: StructureState, lx: number, lz: number, hx: number, hz: number, bottom: number, top: number) {
  const cos = Math.cos(s.rot);
  const sin = Math.sin(s.rot);
  const x = s.x + lx * cos + lz * sin;
  const z = s.z - lx * sin + lz * cos;
  return { x, z, radius: Math.hypot(hx, hz), box: { hx, hz, cos, sin }, bottom, top };
}

/**
 * The boxes players bump into and stand on for a piece: floors are stood on right up to their edges (`full`), ramps
 * slope, walls block; a door wall only beside and over its opening (the jambs and the lintel); a walkway is a deck
 * to walk on with a railing along each side (its ends are open).
 */
export function pieceColliders(s: StructureState, footed: boolean): CylinderCollider[] {
  const [hx, hz] = pieceHalf(s.type);
  const { y } = s;
  if (s.type === "door_wall") {
    const jamb = (4 - DOOR_HALF) / 2;
    return [
      box(s, -(DOOR_HALF + jamb), 0, jamb, WALL_HZ, y, y + FLOOR),
      box(s, DOOR_HALF + jamb, 0, jamb, WALL_HZ, y, y + FLOOR),
      box(s, 0, 0, DOOR_HALF, WALL_HZ, y + DOOR_H, y + FLOOR),
    ];
  }
  if (s.type === "energy_rail") return [box(s, 0, 0, hx, 0.06, y, y + RAIL_H)];
  if (isUpright(s.type)) return [box(s, 0, 0, hx, hz, y, y + FLOOR)];
  if (isRoof(s.type)) return [{ ...box(s, 0, 0, hx, hz, y - STRUCTURE.ROOF, y), full: true }];
  if (s.type === "stairs") {
    const slope = (x: number, width: number, offset: number, depth: number) => ({
      ...box(s, x, 0, width, hz, y + offset - depth, y + FLOOR + offset),
      ramp: { low: y + offset, high: y + FLOOR + offset, depth },
    });
    return [
      { ...slope(0, hx, 0, STRUCTURE.STAIR_DECK), full: true },
      slope(-hx + 0.07, 0.07, RAIL_H, RAIL_H),
      slope(hx - 0.07, 0.07, RAIL_H, RAIL_H),
    ];
  }
  if (s.type === "walkway") {
    const rail = WALKWAY_W / 2 - 0.06;
    return [
      { ...box(s, 0, 0, hx, hz, y - STRUCTURE.WALKWAY_DECK, y), full: true },
      box(s, -rail, 0, 0.06, hz, y, y + RAIL_H),
      box(s, rail, 0, 0.06, hz, y, y + RAIL_H),
    ];
  }
  if (s.type === "ramp")
    return [{ ...box(s, 0, 0, hx, hz, y - 0.5, y + RISE), full: true, ramp: { low: y, high: y + RISE } }];
  return [{ ...box(s, 0, 0, hx, hz, y - SLAB - (footed ? FOOTING : 0), y), full: true }];
}
