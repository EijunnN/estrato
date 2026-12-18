import { isDeck, pieceTop, STRUCTURE, type StructureState, toWorld } from "../data/structures";

const { GRID, FLOOR } = STRUCTURE;

/** A stair can hang from its top landing or stand on its bottom one. */
export function stairContact(stair: StructureState, base: StructureState) {
  if (base.type !== "stairs" && !isDeck(base.type) && base.type !== "walkway") return false;
  for (const side of [-1, 1]) {
    const y = stair.y + (side > 0 ? FLOOR : 0);
    const [x, z] = toWorld(stair, 0, (side * GRID) / 2);
    if (base.type === "stairs") {
      const [bx, bz] = toWorld(base, 0, (-side * GRID) / 2);
      if (Math.abs(y - base.y - (side < 0 ? FLOOR : 0)) < 0.05 && Math.hypot(x - bx, z - bz) < 0.1) return true;
    } else if (Math.abs(y - base.y) < 0.05 && pieceTop(base, x, z, 0.1) !== null) return true;
  }
  return false;
}

/** Adjacent flights cannot support each other without a surviving landing. */
export function stairAnchored(first: StructureState, left: Iterable<StructureState>) {
  const candidates = [...left];
  const seen = new Set([first.id]),
    queue = [first];
  for (const stair of queue) {
    for (const piece of candidates) {
      if (seen.has(piece.id) || !stairContact(stair, piece)) continue;
      if (piece.type !== "stairs") return true;
      seen.add(piece.id);
      queue.push(piece);
    }
  }
  return false;
}
