import type { ItemPort } from "../data/machines";
import type { MachineState } from "../net/protocol";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** A port in the world: the center of its lip and the (horizontal, unit) way its mouth faces. */
export interface PortEnd extends Vec3 {
  dx: number;
  dz: number;
}

export interface Heightfield {
  height(x: number, z: number): number;
}

/** A belt keeps at least this far above the ground (m). */
export const BELT_CLEARANCE = 0.35;
/** Distance between samples along a belt (m). */
const STEP = 0.25;

/** Where a machine's port is in the world (machine on the ground at `groundY`, turned by its `rot`). */
export function portWorld(m: Pick<MachineState, "x" | "z" | "rot">, port: ItemPort, groundY: number): PortEnd {
  const c = Math.cos(m.rot);
  const s = Math.sin(m.rot);
  const yaw = port.yaw + m.rot; // three.js rotation.y: local (x, z) → (x c + z s, -x s + z c)
  return {
    x: m.x + port.x * c + port.z * s,
    y: groundY + port.y,
    z: m.z - port.x * s + port.z * c,
    dx: Math.sin(yaw),
    dz: Math.cos(yaw),
  };
}

/** A belt's centerline, sampled every ~25 cm from the output lip to the input lip. */
export interface BeltPath {
  points: Vec3[];
  /** Unit direction of travel at each point. */
  tangents: Vec3[];
  /** Meters along the belt to each point. */
  dist: number[];
  length: number;
  /** Steepest rise or fall along it (m per horizontal m). */
  slope: number;
}

/**
 * The belt from an output `a` to an input `b`: a cubic Bézier leaving `a` the
 * way its mouth faces and entering `b` against the way its mouth faces, then
 * lifted to stay BELT_CLEARANCE over the ground (and smoothed, only ever
 * upward, so bumps become gentle ramps). Deterministic: client and server
 * get the same belt from the same world.
 */
export function beltPath(a: PortEnd, b: PortEnd, ground: Heightfield): BeltPath {
  const span = Math.hypot(b.x - a.x, b.z - a.z);
  const k = Math.min(6, Math.max(0.6, span * 0.4));
  const c1 = { x: a.x + a.dx * k, y: a.y, z: a.z + a.dz * k };
  const c2 = { x: b.x + b.dx * k, y: b.y, z: b.z + b.dz * k };
  const n = Math.max(4, Math.ceil((span + k) / STEP));
  const points: Vec3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] as const;
    const mix = (key: keyof Vec3) => w[0] * a[key] + w[1] * c1[key] + w[2] * c2[key] + w[3] * b[key];
    points.push({ x: mix("x"), y: mix("y"), z: mix("z") });
  }
  return shapePath(points, ground);
}

/**
 * A path through `points` (first and last: the two lips, kept where they are; the ones between at the height they
 * would be without the ground), lifted to stay BELT_CLEARANCE over `ground` and smoothed only ever upward, with its
 * length, slope and tangents. Shared by the curved and the 90° routes (routing/), so both are measured alike.
 */
export function shapePath(points: Vec3[], ground: Heightfield): BeltPath {
  const n = points.length - 1;
  const y = points.map((p, i) => (i === 0 || i === n ? p.y : Math.max(p.y, ground.height(p.x, p.z) + BELT_CLEARANCE)));
  for (let pass = 0; pass < 6; pass++)
    for (let i = 1; i < n; i++) y[i] = Math.max(y[i] ?? 0, ((y[i - 1] ?? 0) + (y[i] ?? 0) + (y[i + 1] ?? 0)) / 3);
  points.forEach((p, i) => {
    p.y = y[i] ?? p.y;
  });
  const dist = [0];
  let slope = 0;
  for (let i = 1; i <= n; i++) {
    const p = points[i - 1] as Vec3;
    const q = points[i] as Vec3;
    const flat = Math.hypot(q.x - p.x, q.z - p.z);
    dist.push((dist[i - 1] ?? 0) + Math.hypot(flat, q.y - p.y));
    if (flat > 1e-3) slope = Math.max(slope, Math.abs(q.y - p.y) / flat);
  }
  const tangents = points.map((_, i) => {
    const p = points[Math.max(0, i - 1)] as Vec3;
    const q = points[Math.min(n, i + 1)] as Vec3;
    const l = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) || 1;
    return { x: (q.x - p.x) / l, y: (q.y - p.y) / l, z: (q.z - p.z) / l };
  });
  return { points, tangents, dist, length: dist[n] ?? 0, slope };
}

/** Position and direction `d` meters along a path (clamped to its ends). */
export function pointAt(path: BeltPath, d: number, pos: Vec3, dir: Vec3) {
  const { dist, points, tangents } = path;
  const at = Math.max(0, Math.min(path.length, d));
  let lo = 0;
  let hi = dist.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((dist[mid] ?? 0) <= at) lo = mid;
    else hi = mid;
  }
  const d0 = dist[lo] ?? 0;
  const f = Math.min(1, (at - d0) / Math.max(1e-6, (dist[hi] ?? d0) - d0));
  const p = points[lo] as Vec3;
  const q = points[hi] as Vec3;
  const tp = tangents[lo] as Vec3;
  const tq = tangents[hi] as Vec3;
  pos.x = p.x + (q.x - p.x) * f;
  pos.y = p.y + (q.y - p.y) * f;
  pos.z = p.z + (q.z - p.z) * f;
  dir.x = tp.x + (tq.x - tp.x) * f;
  dir.y = tp.y + (tq.y - tp.y) * f;
  dir.z = tp.z + (tq.z - tp.z) * f;
}
