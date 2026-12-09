import { type BeltPath, type Heightfield, type PortEnd, shapePath, type Vec3 } from "../rules/beltCurve";

/** Radius of a 90° bend (m), smaller where the runs beside it are short. */
export const BEND_RADIUS = 1.75;
/** How far a run goes on past a mouth that faces the same way before it turns back (m). */
const LEAD = 1.5;
/** Shortest straight run allowed between two bends or out of a mouth (m). */
const MIN_RUN = 0.3;
const STEP = 0.25;

interface P2 {
  u: number;
  v: number;
}

/** Where the line `p + t·d` meets the line `q + s·e` (t, s), or null if they run side by side. */
function meet(p: P2, d: P2, q: P2, e: P2): { t: number; s: number } | null {
  const det = d.u * -e.v - d.v * -e.u;
  if (Math.abs(det) < 1e-6) return null;
  const ru = q.u - p.u;
  const rv = q.v - p.v;
  return { t: (ru * -e.v - rv * -e.u) / det, s: (d.u * rv - d.v * ru) / det };
}

/**
 * The corners of an orthogonal route from a mouth at the origin facing +u to a mouth at `b` facing `e`, in that
 * mouth's frame: straight on, an L (one bend), or a Z / a hook (two bends); null when there is no such route.
 */
export function corners(b: P2, e: P2): P2[] | null {
  const side = Math.sign(b.v) || 1;
  if (e.u < -0.7) {
    if (Math.abs(b.v) < 0.02 && Math.abs(e.v) < 0.05) return b.u > MIN_RUN ? [] : null;
    const m = b.u / 2;
    const c2 = meet({ u: m, v: 0 }, { u: 0, v: side }, b, e);
    return m > MIN_RUN && c2 && c2.t > MIN_RUN && c2.s > MIN_RUN
      ? [
          { u: m, v: 0 },
          { u: m, v: c2.t * side },
        ]
      : null;
  }
  if (Math.abs(e.v) > 0.7) {
    const c = meet({ u: 0, v: 0 }, { u: 1, v: 0 }, b, e);
    return c && c.t > MIN_RUN && c.s > MIN_RUN && Math.sign(e.v) !== side ? [{ u: c.t, v: 0 }] : null;
  }
  if (e.u > 0.7 && Math.abs(b.v) > 2 * MIN_RUN) {
    const x = Math.max(0, b.u) + LEAD;
    const c2 = meet({ u: x, v: 0 }, { u: 0, v: side }, b, e);
    return c2 && c2.t > MIN_RUN && c2.s > MIN_RUN
      ? [
          { u: x, v: 0 },
          { u: x, v: c2.t * side },
        ]
      : null;
  }
  return null;
}

/**
 * A belt or pipe run square from mouth `a` to mouth `b`: straight out of each, turning 90° (to follow `b`'s way in)
 * on rounded bends of BEND_RADIUS, lifted over `ground` like a curved one (shapePath), so client and server measure
 * the same length, cost and slope. Null if the mouths cannot be joined that way (facing apart, too close…).
 */
export function straightPath(a: PortEnd, b: PortEnd, ground: Heightfield): BeltPath | null {
  const l = Math.hypot(a.dx, a.dz) || 1;
  const ux = a.dx / l;
  const uz = a.dz / l;
  const local = (x: number, z: number): P2 => ({ u: x * ux + z * uz, v: x * -uz + z * ux });
  const cs = corners(local(b.x - a.x, b.z - a.z), local(b.dx, b.dz));
  if (!cs) return null;
  const world = (p: P2) => ({ x: a.x + p.u * ux - p.v * uz, z: a.z + p.u * uz + p.v * ux });
  const route = [{ x: a.x, z: a.z }, ...cs.map(world), { x: b.x, z: b.z }];
  const seg = route.slice(1).map((p, i) => Math.hypot(p.x - (route[i]?.x ?? 0), p.z - (route[i]?.z ?? 0)));
  // Each bend: where it starts and ends along its two runs (a run between two bends lends each half of itself).
  const flat: Array<{ x: number; z: number }> = [route[0] ?? { x: a.x, z: a.z }];
  for (let i = 1; i < route.length - 1; i++) {
    const c = route[i] ?? { x: 0, z: 0 };
    const p = route[i - 1] ?? c;
    const n = route[i + 1] ?? c;
    const [l1, l2] = [seg[i - 1] ?? 0, seg[i] ?? 0];
    const t = Math.min(BEND_RADIUS, i === 1 ? l1 : l1 / 2, i === route.length - 2 ? l2 : l2 / 2);
    const s = { x: c.x + ((p.x - c.x) / l1) * t, z: c.z + ((p.z - c.z) / l1) * t };
    const f = { x: c.x + ((n.x - c.x) / l2) * t, z: c.z + ((n.z - c.z) / l2) * t };
    line(flat, s);
    const k = Math.max(2, Math.ceil((t * 1.6) / STEP));
    for (let j = 1; j <= k; j++) {
      const w = j / k;
      const q = 1 - w;
      flat.push({ x: q * q * s.x + 2 * q * w * c.x + w * w * f.x, z: q * q * s.z + 2 * q * w * c.z + w * w * f.z });
    }
  }
  line(flat, { x: b.x, z: b.z });
  const along = [0];
  for (let i = 1; i < flat.length; i++)
    along.push(
      (along[i - 1] ?? 0) +
        Math.hypot((flat[i]?.x ?? 0) - (flat[i - 1]?.x ?? 0), (flat[i]?.z ?? 0) - (flat[i - 1]?.z ?? 0)),
    );
  const total = along.at(-1) || 1;
  const points: Vec3[] = flat.map((p, i) => ({ x: p.x, y: a.y + ((b.y - a.y) * (along[i] ?? 0)) / total, z: p.z }));
  return shapePath(points, ground);
}

/** Carry `pts` on in a straight line to `to`, a point every STEP at most. */
function line(pts: Array<{ x: number; z: number }>, to: { x: number; z: number }) {
  const from = pts.at(-1) ?? to;
  const n = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / STEP);
  for (let i = 1; i <= n; i++)
    pts.push({ x: from.x + ((to.x - from.x) * i) / n, z: from.z + ((to.z - from.z) * i) / n });
}
