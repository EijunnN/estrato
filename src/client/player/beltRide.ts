import type { BeltTier } from "../../shared/data/ports";
import type { BeltPath } from "../../shared/rules/beltCurve";
import { flowSpeed } from "../../shared/rules/belts";

/**
 * How far from a belt's centerline its band can be stood on (m), how far below its top the feet may be to step on,
 * and how far past its ends it still carries (across the stand between two belts in a row).
 */
export const BELT_RIDE = { HALF: 0.58, STEP: 0.45, END: 0.3 };

/** A belt as the player sees it: its curve and how fast it runs (`slow`: a conduit with no powered anchor). */
export interface RideBelt {
  path: BeltPath;
  tier?: BeltTier;
  slow?: boolean;
  stopped?: boolean;
}

/** The belt under the feet: its top there and the way it carries (m/s, horizontal). */
export interface BeltFloor {
  top: number;
  vx: number;
  vz: number;
}

interface Box {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  y0: number;
  y1: number;
}

/** Bands this close in height count as level with each other (the nearest one wins). */
const TIE = 0.05;

/** Whether (x, z) is out past a belt's end (`side` -1: behind its start, +1: beyond its end) but still near it. */
function beyond(x: number, z: number, p: { x: number; z: number }, t: { x: number; z: number }, side: number) {
  const dx = x - p.x;
  const dz = z - p.z;
  return (dx * t.x + dz * t.z) * side > BELT_RIDE.END && dx * dx + dz * dz < 4 * BELT_RIDE.HALF * BELT_RIDE.HALF;
}

/** Each path's bounds, widened by the band (computed once per path). */
const boxes = new WeakMap<BeltPath, Box>();

function boundsOf(path: BeltPath): Box {
  let b = boxes.get(path);
  if (b) return b;
  b = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, y0: Infinity, y1: -Infinity };
  for (const p of path.points) {
    b.x0 = Math.min(b.x0, p.x - BELT_RIDE.HALF);
    b.x1 = Math.max(b.x1, p.x + BELT_RIDE.HALF);
    b.z0 = Math.min(b.z0, p.z - BELT_RIDE.HALF);
    b.z1 = Math.max(b.z1, p.z + BELT_RIDE.HALF);
    b.y0 = Math.min(b.y0, p.y);
    b.y1 = Math.max(b.y1, p.y);
  }
  boxes.set(path, b);
  return b;
}

/**
 * The highest belt band under the feet at (x, y, z) that they stand on or can step onto, or null. A belt more than a
 * step above the feet is ignored, so players walk freely under raised belts. Belts whose bounds miss the feet cost a
 * few comparisons, so dozens of them are checked every tick for next to nothing. Pure: `out` is reused.
 */
export function beltUnder(
  x: number,
  y: number,
  z: number,
  belts: Iterable<RideBelt>,
  out: BeltFloor = { top: 0, vx: 0, vz: 0 },
): BeltFloor | null {
  const { HALF, STEP } = BELT_RIDE;
  let best = -Infinity;
  let bestD = Infinity;
  for (const belt of belts) {
    const b = boundsOf(belt.path);
    if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1 || y < b.y0 - STEP) continue;
    const { points: pts, tangents: tg } = belt.path;
    const last = pts.length - 2;
    if (last < 0 || beyond(x, z, pts[0]!, tg[0]!, -1) || beyond(x, z, pts[last + 1]!, tg[last + 1]!, 1)) continue;
    for (let i = 0; i <= last; i++) {
      const a = pts[i]!;
      const c = pts[i + 1]!;
      const ex = c.x - a.x;
      const ez = c.z - a.z;
      const len2 = ex * ex + ez * ez;
      // A little past the belt's two ends (`END`), so the stand between two belts in a row still carries.
      const over = BELT_RIDE.END / Math.sqrt(len2 || 1);
      const [lo, hi] = [i === 0 ? -over : 0, i === last ? 1 + over : 1];
      let t = len2 > 1e-9 ? ((x - a.x) * ex + (z - a.z) * ez) / len2 : 0;
      if ((i === 0 && t < lo) || (i === last && t > hi)) continue;
      t = Math.min(hi, Math.max(lo, t));
      const dx = x - (a.x + ex * t);
      const dz = z - (a.z + ez * t);
      const d2 = dx * dx + dz * dz;
      if (d2 > HALF * HALF) continue;
      const top = a.y + (c.y - a.y) * t;
      // The highest band; along one belt (or two at the same height) the nearest stretch, so turns are followed.
      if (y < top - STEP || top < best - TIE || (top <= best + TIE && d2 >= bestD)) continue;
      [best, bestD] = [top, d2];
      const ta = tg[i]!;
      const tb = tg[i + 1]!;
      let tx = ta.x + (tb.x - ta.x) * t;
      let tz = ta.z + (tb.z - ta.z) * t;
      let l = Math.hypot(tx, tz);
      if (l < 1e-6) [tx, tz, l] = [ex, ez, Math.sqrt(len2) || 1];
      const speed = belt.stopped ? 0 : flowSpeed(belt);
      out.top = top;
      out.vx = (tx / l) * speed;
      out.vz = (tz / l) * speed;
    }
  }
  return best > -Infinity ? out : null;
}
