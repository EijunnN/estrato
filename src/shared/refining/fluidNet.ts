import type { FluidKind } from "../fluids/kinds";
import { laneOf, tapOf } from "../fluids/taps";
import { circuitFluid, circuits, nodeKey, tapsOf } from "../fluids/topology";
import type { MachineState, PipeState } from "../net/protocol";
import { type FluidHolder, fluidOf, fluidRole } from "./fluids";

/** Who decides a network's fluid first: what gives it out, then what holds it, then what takes it. */
const RANK = { source: 0, buffer: 1, sink: 2, none: 3 } as const;

/** The fluid a group of single-flange machines gives or takes (null: none of them has one). */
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

/** A machine as placed or as a blueprint draws it: only what tells its fluid is read. */
type Wet = Pick<MachineState, "id" | "type"> & Partial<MachineState>;
const index = (machines: Iterable<Wet>) => {
  const byId = new Map<number, MachineState>();
  for (const m of machines) byId.set(m.id, m as MachineState);
  return byId;
};

/**
 * The fluid the circuit on each flange carries now (null: none yet), as a lookup for checkPipe: client and server
 * both pass it, so a pipe that would put two fluids in one circuit is refused the same way on both. `slot` picks the
 * flange of a machine with several (a refinery's crude inlet is not its naphtha outlet).
 */
export function fluidLookup(machines: Iterable<Wet>, pipes: Iterable<PipeState>) {
  const byId = index(machines);
  const fluid = new Map<number, FluidKind | null>();
  const filters = new Map<number, (readonly FluidKind[])[]>();
  for (const c of circuits(byId, pipes)) {
    const taps = tapsOf(c, byId);
    const f = circuitFluid(taps);
    const limits = taps.flatMap((t) => (t.accepts ? [t.accepts] : []));
    for (const node of c.nodes) {
      fluid.set(node, f);
      if (limits.length) filters.set(node, limits);
    }
  }
  const lookup = (id: number, slot?: number) => {
    const m = byId.get(id);
    return m ? (fluid.get(nodeKey(id, laneOf(m.type, slot))) ?? null) : null;
  };
  lookup.allows = (id: number, slot: number | undefined, kind: FluidKind) => {
    const m = byId.get(id);
    return !m || (filters.get(nodeKey(id, laneOf(m.type, slot)))?.every((list) => list.includes(kind)) ?? true);
  };
  return lookup;
}

/**
 * The fluid the rest of a circuit carries, leaving machine `id` out: what a refinery about to change recipe has to
 * match on its flange `lane` (0: its only one).
 */
export function fluidAround(
  id: number,
  machines: Iterable<Wet>,
  pipes: Iterable<PipeState>,
  lane = 0,
): FluidKind | null {
  const byId = index(machines);
  const me = byId.get(id);
  if (!me) return null;
  const mine = circuits(byId, pipes).find((c) => c.nodes.includes(nodeKey(id, lane)));
  if (!mine) return null;
  return circuitFluid(tapsOf(mine, byId).filter((t) => t.m.id !== id));
}

/** The fluid a machine's flange gives or takes on its own, whatever it is piped to (null: none, or any). */
export const flangeFluidOf = (m: MachineState, slot?: number) => tapOf(m, laneOf(m.type, slot)).fluid;
