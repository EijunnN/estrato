import { MACHINES, type MachineType } from "../data/machines";
import type { MachineState } from "../net/protocol";
import { speedMult } from "../overclock/overclock";
import { flangeFluid, tankOf } from "../petro/process";
import { isPlant } from "../petro/types";
import { type FluidRole, fluidOf, fluidRole } from "../refining/fluids";
import type { FluidKind } from "./kinds";

/** What the first tanks take in or give out at most (L/s); the industrial ones have their own rate. */
export const TANK_FLOW = 8;

/**
 * One circuit's end on a machine: the lane of flanges it joins, what the machine does with the fluid there (gives,
 * takes, holds, or only lets it pass) and which fluid that is (null: none yet, or any of `accepts`). Older machines
 * keep their one fluid in `water`; plants and generators fed by pipe keep one small tank per fluid in `fluids`.
 */
export interface Tap {
  m: MachineState;
  lane: number;
  role: FluidRole;
  fluid: FluidKind | null;
  accepts?: readonly FluidKind[];
  /** Kept in `fluids` (by kind) instead of `water`. */
  keyed: boolean;
  /** Litres it holds at most on this lane. */
  cap: number;
}

/** The lane a pipe on `slot` joins (machines with one hub: always 0). */
export function laneOf(type: MachineType, slot?: number): number {
  const ports = MACHINES[type].fluidPorts;
  if (!ports) return 0;
  return ports[slot ?? 0]?.lane ?? slot ?? 0;
}
/** Every lane of a machine that takes pipes. */
export function lanesOf(type: MachineType): number[] {
  const ports = MACHINES[type].fluidPorts;
  return ports ? [...new Set(ports.map((p, i) => p.lane ?? i))] : [0];
}

const none = (m: MachineState, lane: number): Tap => ({ m, lane, role: "none", fluid: null, keyed: false, cap: 0 });

export function tapOf(m: MachineState, lane: number): Tap {
  const def = MACHINES[m.type];
  if (isPlant(m.type)) {
    const f = flangeFluid(m, lane);
    if (!f) return none(m, lane);
    const role = f.flow === "in" ? "sink" : "source";
    return { m, lane, role, fluid: f.fluid, keyed: true, cap: tankOf(m.type, f.litres) };
  }
  const accepts = def.fluidPorts?.[lane]?.accepts;
  if (accepts) {
    // A generator burns one fuel at a time: what it still holds decides, until it is burned out.
    const held = accepts.find((k) => (m.fluids?.[k] ?? 0) > 0.01);
    const fluid = accepts.length === 1 ? accepts[0]! : (held ?? null);
    return { m, lane, role: "sink", fluid, accepts, keyed: true, cap: def.tank };
  }
  if (m.type === "fluid_dock") {
    const role = m.trainMode === "unload" ? "source" : "sink";
    return { m, lane, role, fluid: m.fluid ?? null, keyed: false, cap: def.tank };
  }
  const role = fluidRole(m.type);
  if (role === "none") return none(m, lane);
  return { m, lane, role, fluid: fluidOf(m), keyed: false, cap: role === "source" ? def.capacity : def.tank };
}

export const level = (t: Tap, kind: FluidKind) => (t.keyed ? (t.m.fluids?.[kind] ?? 0) : t.m.water);

/** Add litres of `kind` at a tap (negative: take); a tank or a dock adopts the fluid it takes. */
export function pour(t: Tap, kind: FluidKind, litres: number) {
  const m = t.m;
  if (t.keyed) {
    m.fluids ??= {};
    m.fluids[kind] = Math.max(0, (m.fluids[kind] ?? 0) + litres);
  } else m.water = Math.max(0, m.water + litres);
}

/** May `kind` come in or go out at this tap? (An empty tank or generator takes what its circuit carries.) */
export function carries(t: Tap, kind: FluidKind): boolean {
  if (t.role === "none") return false;
  if (t.fluid) return t.fluid === kind;
  if (t.accepts) return t.accepts.includes(kind);
  if (t.m.lock) return t.m.lock === kind;
  return t.role === "buffer" || t.m.type === "fluid_dock";
}

/** The most a tap gives in `dt` seconds: what it holds, at no more than its machine pumps or lets through. */
export function gives(t: Tap, kind: FluidKind, dt: number): number {
  const def = MACHINES[t.m.type];
  const held = level(t, kind);
  if (t.role === "buffer" || t.m.type === "fluid_dock") return Math.min(held, dt * (def.rate || TANK_FLOW));
  if (t.keyed) return held;
  return Math.min(held, 2 * dt * def.rate * speedMult(t.m) * (t.m.rich ?? 1));
}

/** The most a tap takes in `dt` seconds (`taken`: what it already took this tick). */
export function room(t: Tap, kind: FluidKind, dt: number, taken = 0): number {
  const free = t.cap - level(t, kind);
  if (t.role !== "buffer" && t.m.type !== "fluid_dock") return free;
  return Math.min(free, dt * (MACHINES[t.m.type].rate || TANK_FLOW) - Math.max(0, taken));
}

/** How far above itself a tap pushes its fluid (m): no limit for the pumps and tanks older than pressure (G11). */
export const headOf = (t: Tap) => MACHINES[t.m.type].head ?? Number.POSITIVE_INFINITY;
