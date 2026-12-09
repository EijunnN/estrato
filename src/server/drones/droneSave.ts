import { isItemId } from "../../shared/data/items";
import { type DroneState, OUTWARD, type Vec3 } from "../../shared/drones/flight";
import type { MachineState } from "../../shared/net/protocol";

const r2 = (v: number) => Math.round(v * 100) / 100;
const vec = (v: Vec3): Vec3 => ({ x: r2(v.x), y: r2(v.y), z: r2(v.z) });
const PHASES: ReadonlySet<string> = new Set([...OUTWARD, "return_takeoff", "returning", "return_landing"]);
const isVec = (v: unknown): v is Vec3 =>
  !!v && typeof v === "object" && ["x", "y", "z"].every((k) => Number.isFinite((v as Record<string, unknown>)[k]));

/** A flight as sent and saved: positions and times to the centimeter. */
export const flightView = (f: DroneState): DroneState => ({
  ...f,
  a: vec(f.a),
  b: vec(f.b),
  dur: r2(f.dur),
  t: r2(f.t),
});

/**
 * Flights from a save, checked field by field: kept only when their home port still stands with its drone, the leg
 * is a real one and every number is finite (a cargo that is not a real item, or empty, is dropped).
 */
export function savedFlights(list: unknown[], machine: (id: number) => MachineState | undefined): DroneState[] {
  const out: DroneState[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== "object") continue;
    const f = raw as DroneState;
    const home = machine(f.id);
    if (home?.type !== "drone_port" || !home.hasDrone || !PHASES.has(f.phase) || !isVec(f.a) || !isVec(f.b)) continue;
    if (![f.target, f.dur, f.t, f.cruise].every(Number.isFinite)) continue;
    const cargo = Array.isArray(f.cargo) && isItemId(f.cargo[0]) && f.cargo[1] > 0 ? f.cargo : null;
    out.push({ ...f, a: { ...f.a }, b: { ...f.b }, cargo: cargo && [cargo[0], Math.floor(cargo[1])] });
  }
  return out;
}
