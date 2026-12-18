import type { Pt } from "./catenary";

/** The magnetic zipline (gear `hands`): how fast it rides and how close a cable must be to hook on. */
export const ZIPLINE = {
  /** Riding speed (m/s), and with SHIFT held. */
  SPEED: 20,
  FAST: 28,
  /** Hooks on to a cable this close to the player's hands (m)… */
  GRAB: 4.5,
  /** …or to one the crosshair passes within RAY_RADIUS of, up to RAY_REACH away. */
  RAY_REACH: 14,
  RAY_RADIUS: 1.2,
  /** The player's feet hang this far under the cable. */
  HANG: 2.15,
  /** Letting go with SPACE throws the player up this fast (m/s), keeping the ride's speed. */
  HOP: 5.5,
};

/** A cable as the zipline sees it: the machines at its ends and where its ports are. */
export interface ZipCable {
  id: number;
  a: number;
  b: number;
  pa: Pt;
  pb: Pt;
  profile?: Float64Array;
}

/** Which way along a cable a ride goes: +1 from `a` to `b`, -1 from `b` to `a`. */
export type ZipDir = 1 | -1;

/** The way along `c` that agrees best with where the player looks (horizontal `look`, any length). */
export function rideDirection(c: ZipCable, look: { x: number; z: number }): ZipDir {
  return (c.pb.x - c.pa.x) * look.x + (c.pb.z - c.pa.z) * look.z >= 0 ? 1 : -1;
}

/**
 * Arriving at machine `node` (a pole or tower) on cable `from`: the next cable to ride without letting go. Of the
 * other cables of that node, the one leaving most in the direction the player looks (horizontal `look`); none if
 * every one of them turns back against the look (dot product ≤ 0).
 */
export function nextCable(
  node: number,
  from: number,
  look: { x: number; z: number },
  cables: Iterable<ZipCable>,
): { cable: ZipCable; dir: ZipDir } | null {
  const len = Math.hypot(look.x, look.z) || 1;
  let best: { cable: ZipCable; dir: ZipDir } | null = null;
  let bestDot = 0;
  for (const c of cables) {
    if (c.id === from || (c.a !== node && c.b !== node)) continue;
    const dir: ZipDir = c.a === node ? 1 : -1;
    const [p, q] = dir === 1 ? [c.pa, c.pb] : [c.pb, c.pa];
    const span = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    const dot = ((q.x - p.x) * look.x + (q.z - p.z) * look.z) / (span * len);
    if (dot > bestDot) [best, bestDot] = [{ cable: c, dir }, dot];
  }
  return best;
}
