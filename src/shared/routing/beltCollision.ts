import type { BeltPath } from "../rules/beltCurve";

type Ends = { from: number; to: number };
export type Obstructed = (path: BeltPath, ends: Ends) => boolean;

// Two 60 cm decks plus their side rails. Leave vertical space for the cargo.
const WIDTH = 0.72;
const HEIGHT = 1;
function bounds({ points }: BeltPath) {
  let left = Infinity,
    right = -Infinity,
    near = Infinity,
    far = -Infinity;
  for (const p of points) {
    left = Math.min(left, p.x);
    right = Math.max(right, p.x);
    near = Math.min(near, p.z);
    far = Math.max(far, p.z);
  }
  return { left, right, near, far };
}
const cache = new WeakMap<BeltPath, ReturnType<typeof bounds>>();
function box(path: BeltPath) {
  const value = cache.get(path) ?? bounds(path);
  cache.set(path, value);
  return value;
}

/** Compare the actual terrain-shaped runs, including bends. A support's lips are only 50 cm apart. */
export function overlap(a: BeltPath, ends: Ends, b: BeltPath, other: Ends) {
  const x = box(a),
    y = box(b);
  if (x.left > y.right + WIDTH || x.right < y.left - WIDTH || x.near > y.far + WIDTH || x.far < y.near - WIDTH)
    return false;
  const before = ends.from === other.to,
    after = ends.to === other.from;
  for (const [i, p] of a.points.entries()) {
    if (p.x < y.left - WIDTH || p.x > y.right + WIDTH || p.z < y.near - WIDTH || p.z > y.far + WIDTH) continue;
    for (let j = 0; j < b.points.length; j++) {
      const q = b.points[j]!;
      if (Math.abs(p.y - q.y) >= HEIGHT - 1e-6 || (p.x - q.x) ** 2 + (p.z - q.z) ** 2 >= WIDTH ** 2) continue;
      if (before && a.dist[i]! + b.length - b.dist[j]! < 0.35) continue;
      if (after && b.dist[j]! + a.length - a.dist[i]! < 0.35) continue;
      return true;
    }
  }
  return false;
}
