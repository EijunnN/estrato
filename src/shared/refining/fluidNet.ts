import type { MachineState, PipeState } from "../net/protocol";
import { networks } from "../rules/network";
import { type FluidHolder, type FluidKind, fluidOf, fluidRole } from "./fluids";

type Wet = FluidHolder & Pick<MachineState, "id">;

/** Who decides a network's fluid first: what gives it out, then what holds it, then what takes it. */
const RANK = { source: 0, buffer: 1, sink: 2, none: 3 } as const;

/** The fluid a group of machines gives or takes (null: none of them has one). */
export function groupFluid(members: Iterable<FluidHolder>): FluidKind | null {
  let best: FluidKind | null = null;
  let rank = 4;
  for (const m of members) {
    const f = fluidOf(m);
    const r = RANK[fluidRole(m.type)];
    if (f && r < rank) [best, rank] = [f, r];
  }
  return best;
}

/** Every pipe network: the machines on it, by id (machines without a pipe are each their own). */
const groups = (machines: Map<number, Wet>, pipes: Iterable<PipeState>) => networks(machines.keys(), pipes);

/**
 * The fluid each machine's pipe network carries now (null: none yet), as a lookup for checkPipe: client and server
 * both pass it, so a pipe that would put water and gas in one network is refused the same way on both.
 */
export function fluidLookup(machines: Iterable<Wet>, pipes: Iterable<PipeState>): (id: number) => FluidKind | null {
  const byId = new Map<number, Wet>();
  for (const m of machines) byId.set(m.id, m);
  const fluid = new Map<number, FluidKind | null>();
  for (const ids of groups(byId, pipes)) {
    const f = groupFluid(ids.map((id) => byId.get(id)).filter((m): m is Wet => !!m));
    for (const id of ids) fluid.set(id, f);
  }
  return (id) => fluid.get(id) ?? null;
}

/** The fluid the rest of machine `id`'s network carries, leaving it out (for a refinery about to change recipe). */
export function fluidAround(id: number, machines: Iterable<Wet>, pipes: Iterable<PipeState>): FluidKind | null {
  const byId = new Map<number, Wet>();
  for (const m of machines) byId.set(m.id, m);
  const mine = groups(byId, pipes).find((ids) => ids.includes(id)) ?? [];
  return groupFluid(mine.filter((other) => other !== id).map((other) => byId.get(other) as Wet));
}
