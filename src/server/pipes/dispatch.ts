import type { FluidKind } from "../../shared/fluids/kinds";
import { circuits, tapsOf } from "../../shared/fluids/topology";
import type { MachineState, PipeState } from "../../shared/net/protocol";
import { runCircuit } from "./flow";

/**
 * The machines and pipes of one network, moved for one tick the way the room does it (flow.ts), for callers that
 * hold a handful of machines and no room: `fill` adds litres to a machine (negative: takes). Returns the flow of each
 * pipe (L/s) and what each tank took.
 */
export function dispatch(
  members: MachineState[],
  pipes: PipeState[],
  kind: FluidKind,
  dt: number,
  fill: (m: MachineState, n: number) => void,
) {
  const machines = new Map(members.map((m) => [m.id, m]));
  const flows = new Map<number, number>();
  const tanks = new Map<MachineState, number>();
  for (const c of circuits(machines, pipes)) {
    if (!c.edges.length) continue;
    const moved = runCircuit(c, tapsOf(c, machines), kind, dt, {
      linkCap: (e) => e.link?.cap ?? Number.POSITIVE_INFINITY,
      pour: (t, _, litres) => fill(t.m, litres),
    });
    for (const [id, flow] of moved.flows) flows.set(id, Math.abs(flow));
    for (const [m, n] of moved.tanks) tanks.set(m, n);
  }
  return { flows, tanks };
}
