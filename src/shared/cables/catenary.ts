/** A point in world space (m, Y up). */
export interface Pt {
  x: number;
  y: number;
  z: number;
}

/** How far a cable between `a` and `b` sags at its middle (m): more the longer the span. */
export const cableSag = (a: Pt, b: Pt) => 0.25 + Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) * 0.06;

/**
 * The point `k` (0 at `a` .. 1 at `b`) of a cable hanging between two ports: a straight line dropped by a parabola
 * that is deepest at the middle. The drawn cable (client/machines/cableGeometry) and the zipline ride the same curve.
 */
export function cablePoint<T extends Pt>(a: Pt, b: Pt, k: number, out: T, profile?: Float64Array): T {
  const drop = cableSag(a, b) * 4 * k * (1 - k);
  out.x = a.x + (b.x - a.x) * k;
  out.y = a.y + (b.y - a.y) * k - drop;
  if (profile) {
    const u = k * (profile.length - 1);
    const i = Math.min(Math.floor(u), profile.length - 2);
    out.y = profile[i]! + (profile[i + 1]! - profile[i]!) * (u - i);
  }
  out.z = a.z + (b.z - a.z) * k;
  return out;
}

/** Length of the cable along its curve (m). */
export function cableLength(a: Pt, b: Pt, steps = 24, profile?: Float64Array): number {
  if (profile) steps = profile.length - 1;
  const p = { x: a.x, y: a.y, z: a.z };
  const q = { x: 0, y: 0, z: 0 };
  let n = 0;
  for (let i = 1; i <= steps; i++) {
    cablePoint(a, b, i / steps, q, profile);
    n += Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
    Object.assign(p, q);
  }
  return n;
}

/** The point of the cable nearest to `p`: where along it (k) and how far away (m). */
export function nearestOnCable(a: Pt, b: Pt, p: Pt, profile?: Float64Array): { k: number; d: number } {
  const q = { x: 0, y: 0, z: 0 };
  const dist = (k: number) => {
    cablePoint(a, b, k, q, profile);
    return Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
  };
  let best = 0;
  let bestD = dist(0);
  for (let i = 1; i <= 32; i++) {
    const d = dist(i / 32);
    if (d < bestD) [best, bestD] = [i / 32, d];
  }
  // Refine around the best sample.
  for (let step = 1 / 64; step > 1e-4; step /= 2)
    for (const k of [best - step, best + step]) {
      if (k < 0 || k > 1) continue;
      const d = dist(k);
      if (d < bestD) [best, bestD] = [k, d];
    }
  return { k: best, d: bestD };
}

/**
 * Does the ray from `o` along unit `dir` pass within `radius` of the cable, no farther than `reach`? Where along the
 * cable (k) and along the ray (t), or null.
 */
export function rayToCable(o: Pt, dir: Pt, a: Pt, b: Pt, reach: number, radius: number, profile?: Float64Array) {
  const q = { x: 0, y: 0, z: 0 };
  let hit: { k: number; t: number; d: number } | null = null;
  for (let i = 0; i <= 48; i++) {
    const k = i / 48;
    cablePoint(a, b, k, q, profile);
    const t = (q.x - o.x) * dir.x + (q.y - o.y) * dir.y + (q.z - o.z) * dir.z;
    if (t < 0 || t > reach) continue;
    const d = Math.hypot(o.x + dir.x * t - q.x, o.y + dir.y * t - q.y, o.z + dir.z * t - q.z);
    if (d <= radius && (!hit || d < hit.d)) hit = { k, t, d };
  }
  return hit;
}
