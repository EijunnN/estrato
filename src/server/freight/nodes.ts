import type { MachineState } from "../../shared/net/protocol";
import type { MachineSim } from "../machines/MachineSim";

const cache = new WeakMap<
  MachineSim,
  { rev: number; stations: MachineState[]; nodes: MachineState[]; pumps: MachineState[] }
>();
/** Skip unrelated factory buildings on each logistics tick. Entries are live machine references. */
export function network(sim: MachineSim) {
  const old = cache.get(sim);
  if (old?.rev === sim.rev) return old;
  const nodes = [...sim.all.values()].filter((m) => m.type === "train_station" || m.type === "rail_pillar");
  const next = {
    pumps: [...sim.all.values()].filter((m) => m.type === "fuel_station"),
    rev: sim.rev,
    nodes,
    stations: nodes.filter((m) => m.type === "train_station"),
  };
  cache.set(sim, next);
  return next;
}
