import {
  isDeck,
  isRail,
  isWall,
  pieceTop,
  quarterTurn,
  STRUCTURE,
  type StructureState,
  type StructureType,
  toLocal,
  toWorld,
} from "../data/structures";
import { walkwaySpots } from "./walkway";

const { GRID, FLOOR, RISE } = STRUCTURE;
const HALF = GRID / 2;
type Spot = Omit<StructureState, "type" | "id">;
/** Where a floor piece may go against its neighbors: beside a foundation or ramp, or on top of a wall. */
function floorSpots(type: StructureType, rot: number, list: StructureState[]): Spot[] {
  const out: Spot[] = [];
  for (const n of list) {
    if (n.type === "walkway" || isRail(n.type)) continue; // floors do not snap to walkways, nor stand on rails
    if (n.type === "pillar") {
      // Keep the 8 m lattice of the slab underneath, even for a corner column.
      const anchor = list.find((f) => isDeck(f.type) && f.y <= n.y && pieceTop(f, n.x, n.z, 0.01) !== null);
      const offsets = (d: number) => (Math.abs(d) < 0.05 ? [0] : [Math.sign(d) * HALF, -Math.sign(d) * HALF]);
      for (const dx of offsets(anchor ? anchor.x - n.x : 0))
        for (const dz of offsets(anchor ? anchor.z - n.z : 0))
          out.push({ x: n.x + dx, z: n.z + dz, y: n.y + FLOOR, rot });
      continue;
    }
    if (n.type === "stairs") {
      for (const side of [-1, 1]) {
        const [x, z] = toWorld(n, 0, side * GRID);
        out.push({ x, z, y: n.y + (side > 0 ? FLOOR : 0), rot: n.rot });
      }
      continue;
    }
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
      if (isDeck(type)) {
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
    if (isWall(n.type) && !isRail(n.type)) out.push({ x: n.x, y: n.y + FLOOR, z: n.z, rot: n.rot });
    if (!isDeck(n.type)) continue;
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

function columnSpots(list: StructureState[], rot: number) {
  const out: Spot[] = [];
  for (const n of list) {
    if (n.type === "pillar") out.push({ x: n.x, y: n.y + FLOOR, z: n.z, rot });
    if (!isDeck(n.type)) continue;
    for (const dx of [-HALF, 0, HALF])
      for (const dz of [-HALF, 0, HALF]) {
        if (dx || dz) out.push({ x: n.x + dx, y: n.y, z: n.z + dz, rot });
      }
  }
  return out;
}

function stairSpots(list: StructureState[], down?: boolean, aimY?: number) {
  const out: Spot[] = [];
  for (const n of list) {
    if (n.type === "stairs") {
      for (const side of [-1, 1]) {
        const [x, z] = toWorld(n, 0, side * GRID);
        out.push({ x, z, y: n.y + side * FLOOR, rot: n.rot });
      }
    } else if (isDeck(n.type) || n.type === "walkway") {
      for (const turn of n.type === "walkway" ? [0, 2] : [0, 1, 2, 3]) {
        const rot = quarterTurn(n.rot + (turn * Math.PI) / 2);
        const [x, z] = toWorld({ ...n, rot }, 0, GRID);
        const descend = down ?? (aimY === undefined ? undefined : aimY < n.y - 0.01);
        if (descend !== true) out.push({ x, z, y: n.y, rot });
        if (descend !== false) out.push({ x, z, y: n.y - FLOOR, rot: quarterTurn(rot + Math.PI) });
      }
    }
  }
  return out;
}

export function neighborSpots(type: StructureType, rot: number, list: StructureState[], down?: boolean, aimY?: number) {
  if (isWall(type)) return wallSpots(list);
  if (type === "walkway") return walkwaySpots(list);
  if (type === "stairs") return stairSpots(list, down, aimY);
  if (type === "pillar") return columnSpots(list, rot);
  return floorSpots(type, rot, list);
}
