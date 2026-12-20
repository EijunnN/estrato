import { MACHINES } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { altOf, HOVER, hoverSurface, isHover, NO_CHARGE } from "../../shared/vehicles/hover";
import type { Drive } from "../../shared/vehicles/msgs";
import type { RoverState } from "../../shared/vehicles/rover";
import { type Road, surface } from "../../shared/vehicles/roverPhysics";
import type { MachineSim } from "../machines/MachineSim";
import { refuel } from "../petro/refuel";
import { drive } from "./operations";

/** Where a vehicle rests at a pose, each kind by its own rules. */
export const ground = (d: Road, r: RoverState) => (isHover(r) ? hoverSurface(d, r) : surface(d, r));
/** How hard a vehicle may pull away and how fast it may go (m/s², m/s): what the server allows of a driver. */
export const limits = (r: RoverState) =>
  isHover(r) ? ([HOVER.ACCEL * 1.6 + 0.5, HOVER.BOOST + 0.05] as const) : ([6.1, 20.05] as const);
/** The pose a player steps out from: a hover's is down at the surface it floats over. */
export const foot = (r: RoverState) => (isHover(r) ? { ...r, y: r.y - altOf(r) } : r);

/** A driver's move, checked: a Rover by its own rules, a hover here (speed, reach, obstacles, height and charge). */
export function steer(r: RoverState, m: Drive, d: Road, dt: number) {
  if (!isHover(r)) return drive(r, m, d, dt);
  const { x, y, z, yaw, pitch, roll, speed, steer: turn, braking } = m;
  const alt = m.alt ?? Number.NaN;
  const [accel, top] = limits(r);
  const len = Math.hypot(x - r.x, z - r.z);
  if (
    ![x, y, z, yaw, pitch, roll, speed, turn, alt].every(Number.isFinite) ||
    typeof braking !== "boolean" ||
    Math.abs(turn) > 1 ||
    speed < -HOVER.REVERSE - 0.05 ||
    speed > top ||
    Math.abs(speed) > Math.abs(r.speed) + accel * dt ||
    len > Math.min(top, Math.abs(r.speed) + accel * dt) * dt ||
    Math.abs(yaw - r.yaw) > HOVER.TURN * dt + 0.02 ||
    alt < HOVER.MIN_ALT ||
    alt > HOVER.MAX_ALT ||
    Math.abs(alt - altOf(r)) > HOVER.LIFT * dt + 0.05
  )
    return t("fleet.badMove");
  const cost = len * HOVER.COST * (Math.abs(speed) > HOVER.TOP + 0.5 ? HOVER.BOOST_COST : 1);
  if ((len || speed) && r.fuelMJ <= cost) return NO_CHARGE();
  const steps = Math.max(1, Math.ceil(len / 0.5));
  const at = { ...r, alt };
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    Object.assign(at, { x: r.x + k * (x - r.x), z: r.z + k * (z - r.z), yaw: r.yaw + k * (yaw - r.yaw) });
    const g = hoverSurface(d, at);
    if (g.reason) return g.reason;
    at.y = Math.max(g.y - 0.5, Math.min(at.y, g.y + 40)); // it may still be floating down to it
  }
  const rest = hoverSurface(d, at).y;
  if (y < rest - 0.6 || y > Math.max(r.y, rest) + 0.6) return t("fleet.badHeight");
  r.fuelMJ -= cost;
  Object.assign(r, { x, y, z, yaw, pitch, roll, speed, steer: turn, braking, alt });
}

/** Stations charge the hover parked over them out of the power their network gave them (consumers.ts: progress). */
export function recharge(
  machines: Iterable<MachineState>,
  rovers: RoverState[],
  touch: (id: number) => void,
  publish: (r: RoverState) => void,
) {
  if (!rovers.some(isHover)) return;
  for (const pad of machines) {
    if (pad.type !== "hover_pad") continue;
    const near = (r: RoverState) => Math.hypot(r.x - pad.x, r.z - pad.z) < HOVER.PAD_REACH;
    const r = rovers.find((h) => isHover(h) && !h.speed && h.fuelMJ < HOVER.TANK && near(h));
    if ((pad.recharge ?? 0) !== (r ? 1 : 0)) {
      pad.recharge = r ? 1 : 0;
      touch(pad.id);
    }
    if (!r || pad.adrift || pad.progress <= 0) continue;
    const shown = Math.floor(r.fuelMJ / 4);
    r.fuelMJ = Math.min(HOVER.TANK, r.fuelMJ + (pad.progress * MACHINES.hover_pad.drawKW) / 1000);
    pad.progress = 0;
    if (Math.floor(r.fuelMJ / 4) !== shown || r.fuelMJ >= HOVER.TANK) publish(r);
  }
}

/** What machines do for parked vehicles each tick: pads charge hovers, refuelling stations fill Rovers. */
export function service(sim: MachineSim, rovers: RoverState[], publish: (r: RoverState) => void) {
  const touch = (id: number) => sim.touch(id);
  recharge(sim.all.values(), rovers, touch, publish);
  refuel(sim.all.values(), rovers, touch, publish);
}
