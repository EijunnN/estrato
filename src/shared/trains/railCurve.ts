import { WORLD } from "../data/constants";
import type { MachineType } from "../data/machines";
import type { MachineState } from "../net/protocol";
import { type BeltPath, type Heightfield, type PortEnd, portWorld, type Vec3 } from "../rules/beltCurve";
import { machineGroundY } from "../rules/placement";

/** The railway's geometry: where rails join stations and pillars, and the curve between them (client and server). */
export const RAIL = {
  /** Rail head above the ground its station or pillar stands on (m), as RAIL_Y in the Blender scripts. */
  Y: 1.1,
  /** Shortest and longest rail along its curve (m). */
  MIN_SPAN: 8,
  MAX_SPAN: 48,
  /** Meters of track one rail item lays. */
  METERS_PER_ITEM: 6,
  /** Steepest grade (rise per horizontal meter) and tightest curve (m). */
  MAX_SLOPE: 0.2,
  MIN_RADIUS: 6,
  /** The rail head keeps at least this far over the ground or the water between its ends (m). */
  CLEARANCE: 1.1,
  /** Distance between samples along a rail (m). */
  STEP: 0.5,
  /** A station's track, port to port (m): a train stops with its middle at the station's center. */
  STATION_LEN: 15,
};

/** Machines rails end on: stations (one rail per port) and pillars (two per port: a simple switch). */
export type RailNode = Extract<MachineType, "train_station" | "rail_pillar">;
const port = (z: number, yaw: number) => ({ kind: "out" as const, x: 0, y: RAIL.Y, z, yaw });
/** Port 0 faces +Z, port 1 faces −Z (RAIL_PORTS in tools/blender/machines/*.py); a train goes in one and out the other. */
export const RAIL_PORTS: Record<RailNode, ReturnType<typeof port>[]> = {
  train_station: [port(RAIL.STATION_LEN / 2, 0), port(-RAIL.STATION_LEN / 2, Math.PI)],
  rail_pillar: [port(0, 0), port(0, Math.PI)],
};
export const RAILS_PER_PORT: Record<RailNode, number> = { train_station: 1, rail_pillar: 2 };
export const isRailNode = (type: MachineType): type is RailNode => type === "train_station" || type === "rail_pillar";

type End = Pick<MachineState, "type" | "x" | "z" | "rot" | "y">;

/** Where port `p` of a station or pillar is in the world, and the way it faces. */
export function railEnd(m: End, p: number, world: Heightfield): PortEnd {
  const ports = isRailNode(m.type) ? RAIL_PORTS[m.type] : RAIL_PORTS.rail_pillar;
  return portWorld(m, ports[p] ?? port(0, 0), machineGroundY(m, world));
}

/** What rails rest over: the ground, or the water's surface. */
const overWater = (world: Heightfield): Heightfield => ({
  height: (x, z) => Math.max(world.height(x, z), WORLD.SEA_LEVEL),
});

/** A rail's centerline (a BeltPath) and its tightest horizontal curve (m). */
export type RailPath = BeltPath & { radius: number };

/**
 * The rail from port `a` to port `b`: a cubic Hermite curve leaving `a` the way it faces and entering `b` against
 * the way it faces (so the track runs on smoothly through every pillar and station), easing in height between the two,
 * then lifted to keep CLEARANCE over the ground and the water (smoothed upward: hills become gentle ramps).
 */
export function railPath(a: PortEnd, b: PortEnd, world: Heightfield): RailPath {
  const span = Math.hypot(b.x - a.x, b.z - a.z);
  const k = Math.max(1, span);
  const n = Math.max(8, Math.ceil((span * 1.3) / RAIL.STEP));
  const points: Vec3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const t2 = t * t;
    const t3 = t2 * t;
    const [h00, h10, h01, h11] = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2];
    points.push({
      x: h00 * a.x + h10 * k * a.dx + h01 * b.x - h11 * k * b.dx,
      y: h00 * a.y + h01 * b.y,
      z: h00 * a.z + h10 * k * a.dz + h01 * b.z - h11 * k * b.dz,
    });
  }
  const ground = overWater(world);
  const y = points.map((p, i) => (i === 0 || i === n ? p.y : Math.max(p.y, ground.height(p.x, p.z) + RAIL.CLEARANCE)));
  for (let pass = 0; pass < 8; pass++)
    for (let i = 1; i < n; i++) y[i] = Math.max(y[i] ?? 0, ((y[i - 1] ?? 0) + (y[i] ?? 0) + (y[i + 1] ?? 0)) / 3);
  points.forEach((p, i) => {
    p.y = y[i] ?? p.y;
  });
  return measure(points);
}

/** Distances, tangents, steepest grade and tightest curve of a sampled centerline. */
export function measure(points: Vec3[]): RailPath {
  const n = points.length - 1;
  const dist = [0];
  let slope = 0;
  let curve = 0;
  for (let i = 1; i <= n; i++) {
    const p = points[i - 1] as Vec3;
    const q = points[i] as Vec3;
    const flat = Math.hypot(q.x - p.x, q.z - p.z);
    dist.push((dist[i - 1] ?? 0) + Math.hypot(flat, q.y - p.y));
    if (flat > 1e-3) slope = Math.max(slope, Math.abs(q.y - p.y) / flat);
    const o = points[i - 2];
    if (!o || flat < 1e-3) continue;
    const a1 = Math.atan2(p.x - o.x, p.z - o.z);
    const a2 = Math.atan2(q.x - p.x, q.z - p.z);
    const turn = Math.abs(Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1)));
    curve = Math.max(curve, turn / Math.max(1e-3, (flat + Math.hypot(p.x - o.x, p.z - o.z)) / 2));
  }
  const tangents = points.map((_, i) => {
    const p = points[Math.max(0, i - 1)] as Vec3;
    const q = points[Math.min(n, i + 1)] as Vec3;
    const l = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) || 1;
    return { x: (q.x - p.x) / l, y: (q.y - p.y) / l, z: (q.z - p.z) / l };
  });
  const radius = curve > 1e-6 ? 1 / curve : Number.POSITIVE_INFINITY;
  return { points, tangents, dist, length: dist[n] ?? 0, slope, radius };
}
