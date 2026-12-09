import type { ItemId } from "../data/items";
import { smoothstep } from "../util/math";

/** Cargo drones and their ports: the numbers both the server's simulation and the client's drawing use. */
export const DRONE = {
  /** Units a drone carries per trip (one kind of item), and the stack that sends it off at once. */
  CARGO: 40,
  BATCH: 20,
  /** A smaller load that has not grown for this long (s) goes anyway, so no remainder is ever stuck on the pad. */
  WAIT: 5,
  /** Seconds on the pad after landing before it may fly again (it charges, drawing the port's power). */
  RECHARGE: 3,
  /** Cruise this far above the highest ground (or port) under the route (m). */
  CLEARANCE: 24,
  /** Cruise speeds out and back (m/s). */
  SPEED: 18,
  RETURN_SPEED: 22,
  CHANNELS: 8,
  /** The pad's deck above the port's ground point (m, machine space; drone_port.py PAD_Y). */
  PAD_Y: 1.2,
} as const;

/** The legs of a trip: up, across, down at the receiver; then up, back and down at home. */
export type DronePhase = "takeoff" | "outbound" | "landing" | "return_takeoff" | "returning" | "return_landing";
/** The fixed length of the vertical legs (s); the cruise legs take distance / speed. */
export const LEG_SECONDS: Record<"takeoff" | "landing" | "return_takeoff" | "return_landing", number> = {
  takeoff: 2.5,
  landing: 2.5,
  return_takeoff: 2,
  return_landing: 2,
};
/** The phases flown toward the receiver (aborted, back home, if it goes away). */
export const OUTWARD: ReadonlySet<DronePhase> = new Set(["takeoff", "outbound", "landing"]);

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * A drone in the air, as the server keeps, saves and sends it (only when its phase changes; clients fly it between):
 * it belongs to port `id` (one drone per port) and flies to port `target`; this leg goes from `a` to `b` in `dur`
 * seconds, `t` of them flown. `cargo`: what it carries, if anything.
 */
export interface DroneState {
  id: number;
  target: number;
  phase: DronePhase;
  a: Vec3;
  b: Vec3;
  dur: number;
  t: number;
  cruise: number;
  cargo: [ItemId, number] | null;
}

/** Where a drone is `t` seconds into its leg: eased in and out, so it lifts off, cruises and settles smoothly. */
export function flightPos(f: Pick<DroneState, "a" | "b" | "dur">, t: number, out: Vec3 = { x: 0, y: 0, z: 0 }): Vec3 {
  const k = smoothstep(0, 1, f.dur > 0 ? t / f.dur : 1);
  out.x = f.a.x + (f.b.x - f.a.x) * k;
  out.y = f.a.y + (f.b.y - f.a.y) * k;
  out.z = f.a.z + (f.b.z - f.a.z) * k;
  return out;
}

/** The pad a drone lands on: the port's center, PAD_Y above its ground point. */
export const padOf = (m: { x: number; z: number }, groundY: number): Vec3 => ({
  x: m.x,
  y: groundY + DRONE.PAD_Y,
  z: m.z,
});

/**
 * A safe cruise height between two pads: the highest ground sampled every few meters along the route (or the tops of
 * both ports, `top` above their pads), plus CLEARANCE, so a drone never cuts through a hill or a factory.
 */
export function cruiseHeight(height: (x: number, z: number) => number, a: Vec3, b: Vec3, top: number): number {
  const dist = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(2, Math.ceil(dist / 6));
  let high = Math.max(a.y, b.y) + top;
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    high = Math.max(high, height(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k));
  }
  return high + DRONE.CLEARANCE;
}

/** A port's channel as players read it: number and color. */
export const CHANNEL_COLORS = ["#4fe0ff", "#ffb43a", "#6dff9a", "#ff6ad5", "#b894ff", "#ff6a4a", "#f5f07a", "#7aa8ff"];
export const channelColor = (ch: number) =>
  CHANNEL_COLORS[(ch - 1 + CHANNEL_COLORS.length) % CHANNEL_COLORS.length] ?? "#fff";
