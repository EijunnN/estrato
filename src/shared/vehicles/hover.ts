import { WORLD } from "../data/constants";
import { MACHINES } from "../data/machines";
import { toWorld } from "../data/structures";
import { t } from "../i18n/t";
import { machineGroundY } from "../rules/placement";
import type { RoverState } from "./rover";
import { blocked, height, type Road } from "./roverPhysics";

/**
 * The Hover Explorer: a second kind of vehicle (RoverState.kind "hover"). It floats ALT metres over whatever is under
 * it (ground, decks or water), so lakes and rough ground do not stop it; it runs on a charge (MJ) it takes from a
 * recharge station, never on fuel. Speeds in m/s, COST in MJ per metre (BOOST_COST times that past TOP).
 */
export const HOVER = {
  ...{ TOP: 32, BOOST: 48, REVERSE: 10, ACCEL: 11, BRAKE: 26, TURN: 1.7 },
  ...{ MIN_ALT: 0.9, MAX_ALT: 6, LIFT: 3, STEP: 2.4 },
  ...{ TANK: 400, COST: 0.1, BOOST_COST: 2.5, TRUNK: 400, PAD_REACH: 2.6 },
} as const;
export const isHover = (r: Pick<RoverState, "kind">) => r.kind === "hover";
/** Why a hover with no charge stays put. */
export const NO_CHARGE = () => t("build.noCharge");
/** The four thruster pods in the hull's frame (nose -Z, like the Rover): front left, front right, rear left, rear right. */
export const PODS = [
  [-1.55, -1.75],
  [1.55, -1.75],
  [-1.55, 1.75],
  [1.55, 1.75],
] as const;
type Pose = Pick<RoverState, "x" | "y" | "z" | "yaw" | "id"> & { alt?: number };
export const altOf = (p: { alt?: number }) => Math.min(HOVER.MAX_ALT, Math.max(HOVER.MIN_ALT, p.alt ?? HOVER.MIN_ALT));

/** Where the hull floats at a pose: over the highest thing under its pods, leaning half of what the ground does. */
export function hoverSurface(d: Road, p: Pose) {
  const pose = { ...p, rot: p.yaw };
  const under = (a: number, b: number) => {
    const [x, z] = toWorld(pose, a, b);
    return Math.max(height(d, x, z, p.y), WORLD.SEA_LEVEL);
  };
  const [fl, fr, bl, br] = PODS.map(([a, b]) => under(a, b)) as [number, number, number, number];
  const floor = Math.max(fl, fr, bl, br, under(0, 0));
  const y = floor + altOf(p);
  const pitch = Math.atan2(fl + fr - bl - br, 7) * 0.5;
  const roll = Math.atan2(fr + br - fl - bl, 6.2) * 0.5;
  let reason: string | undefined;
  if (y - p.y > HOVER.STEP) reason = t("build.wallTooHigh");
  for (const m of d.machines) {
    if (reason || m.type === "hover_pad") continue; // it parks over its station
    const base = machineGroundY(m, d.world);
    if (Math.hypot(p.x - m.x, p.z - m.z) < 1.7 + MACHINES[m.type].radius && y - 0.4 < base + MACHINES[m.type].height)
      if (y + 1.6 > base) reason = t("build.machineInWay");
  }
  const clear = { ...d, machines: [] };
  for (const offset of [-1.4, 0, 1.4]) {
    const [x, z] = toWorld(pose, 0, offset);
    reason ??= blocked(clear, { ...p, x, z, y }, 1.5);
  }
  return { y, pitch, roll, reason };
}

export interface HoverKeys {
  gas: number;
  turn: number;
  /** -1 sink, 1 climb. */
  lift: number;
  brake: boolean;
  boost: boolean;
}

/** One step of the pilot's own hover (the server checks the result: server/vehicles/hoverOps.ts). */
export function stepHover(r: RoverState, d: Road, dt: number, k: HoverKeys) {
  const v = r.speed;
  r.braking = k.brake;
  r.steer += (k.turn - r.steer) * (1 - Math.exp(-5 * dt));
  const target = k.brake ? 0 : k.gas > 0 ? (k.boost ? HOVER.BOOST : HOVER.TOP) : k.gas < 0 ? -HOVER.REVERSE : 0;
  const limit = dt * (k.brake ? HOVER.BRAKE : k.gas ? HOVER.ACCEL * (k.boost ? 1.6 : 1) : 4);
  r.speed += Math.min(limit, Math.max(-limit, target - v));
  const dist = (r.speed + v) * 0.5 * dt;
  const yaw = r.yaw + (r.steer * HOVER.TURN * dt) / (1 + 0.03 * Math.abs(v));
  const alt = Math.min(HOVER.MAX_ALT, Math.max(HOVER.MIN_ALT, altOf(r) + k.lift * HOVER.LIFT * dt));
  const x = r.x - dist * Math.sin(yaw);
  const z = r.z - dist * Math.cos(yaw);
  const ground = hoverSurface(d, { ...r, x, z, yaw, alt });
  if (ground.reason) {
    r.speed = 0;
    return ground.reason;
  }
  const ease = 1 - Math.exp(-5 * dt);
  const bank = -r.steer * Math.min(1, Math.abs(r.speed) / HOVER.TOP) * 0.45; // it leans into its turns
  const nose = ((r.speed - v) / Math.max(dt, 1e-3)) * 0.006; // and squats a little as it pulls away
  Object.assign(r, { x, z, yaw, alt });
  r.y = Math.max(ground.y - 0.5, r.y + (ground.y - r.y) * ease); // settles like a float, never into the ground
  r.pitch += (ground.pitch + nose - r.pitch) * ease;
  r.roll += (ground.roll + bank - r.roll) * ease;
}
