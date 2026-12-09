import { MACHINES } from "../../shared/data/machines";
import type { MachineState } from "../../shared/net/protocol";
import { speedMult } from "../../shared/overclock/overclock";
import { type FluidKind, fluidOf, fluidRole } from "../../shared/refining/fluids";

/** Fluid leaves a network's sources at most this many times their pumping rate, cores included (they can empty a full buffer). */
const SURGE = 2;
/** What a tank takes in or gives out at most (L/s). */
export const TANK_FLOW = 8;

/** One network's move for one tick: litres sent (for the pipes' flow) and each tank's net change. */
export interface NetworkMove {
  litres: number;
  tanks: Map<MachineState, number>;
}

/**
 * Share `litres` evenly among `targets` (each at most `room(m)`); a target with less room than its share takes what
 * fits and the rest goes round again. Returns what was placed, each target's part passed to `put`.
 */
function share(
  targets: MachineState[],
  litres: number,
  room: (m: MachineState) => number,
  put: (m: MachineState, l: number) => void,
): number {
  let left = litres;
  let open = targets.filter((m) => room(m) > 1e-6);
  while (left > 1e-6 && open.length) {
    const each = left / open.length;
    for (const m of open) {
      const take = Math.min(each, room(m));
      put(m, take);
      left -= take;
    }
    open = open.filter((m) => room(m) > 1e-6);
  }
  return litres - left;
}

/**
 * One network of one fluid (`kind`) for `dt`: what its sources (pumps, gas collectors) have ready goes first to the
 * sinks that take that fluid (turbines, reactors, refineries), shared evenly; tanks then give what the sinks still
 * lack, and take what the sources have left, each up to TANK_FLOW. `fill` adds litres to a machine (negative: takes).
 */
export function moveFluid(
  members: MachineState[],
  kind: FluidKind,
  dt: number,
  fill: (m: MachineState, l: number) => void,
): NetworkMove {
  const tanks = new Map<MachineState, number>();
  const sources = members.filter((m) => fluidRole(m.type) === "source" && fluidOf(m) === kind);
  const sinks = members.filter((m) => fluidRole(m.type) === "sink" && fluidOf(m) === kind);
  const buffers = members.filter((m) => fluidRole(m.type) === "buffer" && (m.fluid ?? kind) === kind);
  const ready = sources.reduce((l, m) => l + m.water, 0);
  const surge = sources.reduce((l, m) => l + MACHINES[m.type].rate * speedMult(m) * SURGE * dt, 0);
  const sinkRoom = (m: MachineState) => MACHINES[m.type].tank - m.water;
  const gave = new Map<MachineState, number>();
  const tankOut = (m: MachineState) => Math.min(m.water, TANK_FLOW * dt) - (gave.get(m) ?? 0);
  const tankIn = (m: MachineState) => Math.min(MACHINES[m.type].tank - m.water, TANK_FLOW * dt - (tanks.get(m) ?? 0));
  // 1. sources to sinks; 2. tanks to sinks; 3. what the sources have left into tanks.
  const toSinks = share(sinks, Math.min(ready, surge), sinkRoom, fill);
  const fromTanks = share(
    sinks,
    buffers.reduce((l, m) => l + tankOut(m), 0),
    sinkRoom,
    fill,
  );
  let owed = fromTanks;
  for (const t of buffers) {
    const out = Math.min(owed, tankOut(t));
    if (out <= 0) continue;
    gave.set(t, out);
    owed -= out;
    fill(t, -out);
    tanks.set(t, -out);
  }
  const toTanks = share(buffers, Math.min(ready, surge) - toSinks, tankIn, (m, l) => {
    fill(m, l);
    tanks.set(m, (tanks.get(m) ?? 0) + l);
  });
  // Draw what the sources sent from them, each in proportion to what it had.
  const sent = toSinks + toTanks;
  for (const m of sources) fill(m, ready > 0 ? -sent * (m.water / ready) : 0);
  return { litres: sent + fromTanks, tanks };
}
