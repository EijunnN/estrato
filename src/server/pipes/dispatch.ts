import { MACHINES } from "../../shared/data/machines";
import { limit } from "../../shared/hydraulics/lines";
import type { MachineState, PipeState } from "../../shared/net/protocol";
import { speedMult } from "../../shared/overclock/overclock";
import { type FluidKind, fluidOf, fluidRole } from "../../shared/refining/fluids";
import { TANK_FLOW } from "./fluidFlow";

type Edge = { a: number; b: number; left: number; id: number };
type Route = { from: MachineState; to: MachineState; edges: Edge[] };
const EPS = 1e-8;

/** Allocate each line's litre budget once per tick, including tank traffic.
 * Share bottlenecks between simultaneous requests, retry on alternate paths. */
export function dispatch(
  members: MachineState[],
  pipes: PipeState[],
  kind: FluidKind,
  dt: number,
  fill: (m: MachineState, n: number) => void,
) {
  const graph = new Map<number, Edge[]>(),
    flows = new Map<number, number>(),
    tanks = new Map<MachineState, number>();
  for (const p of pipes) {
    const edge = { a: p.a, b: p.b, left: dt * limit(p.grade), id: p.id };
    for (const id of [p.a, p.b]) {
      const row = graph.get(id) ?? [];
      row.push(edge);
      graph.set(id, row);
    }
  }
  const sources = new Map<number, MachineState>(),
    buffers = new Map<number, MachineState>(),
    sinks: MachineState[] = [];
  const stock = new Map<number, number>();
  for (const m of members) {
    const role = fluidRole(m.type);
    if (role === "buffer" && (m.fluid ?? kind) === kind) {
      buffers.set(m.id, m);
      stock.set(m.id, Math.min(m.water, dt * TANK_FLOW));
    } else if (fluidOf(m) === kind) {
      if (role === "source") {
        sources.set(m.id, m);
        stock.set(m.id, Math.min(m.water, 2 * dt * MACHINES[m.type].rate * speedMult(m)));
      } else if (role === "sink") sinks.push(m);
    }
  }
  function route(to: MachineState, from: Map<number, MachineState>): Route | undefined {
    const queue = [to.id],
      prev = new Map<number, Edge>();
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i]!;
      for (const edge of graph.get(id) ?? []) {
        const k = edge.a === id ? edge.b : edge.a;
        if (edge.left < EPS || k === to.id || prev.has(k)) continue;
        prev.set(k, edge);
        const m = from.get(k);
        if (m && (stock.get(k) ?? 0) > EPS) {
          const edges: Edge[] = [];
          for (let j = k; j !== to.id; ) {
            const e = prev.get(j)!;
            edges.push(e);
            j = e.a === j ? e.b : e.a;
          }
          return { from: m, to, edges };
        }
        queue.push(k);
      }
    }
  }
  const room = (m: MachineState) =>
    Math.min(
      MACHINES[m.type].tank - m.water,
      m.type === "fluid_tank" ? dt * TANK_FLOW - Math.max(0, tanks.get(m) ?? 0) : Infinity,
    );
  function serve(from: Map<number, MachineState>, targets: MachineState[]) {
    if (!from.size || !targets.length) return;
    for (;;) {
      if (![...from.keys()].some((id) => stock.get(id)! > EPS)) return;
      const paths: Route[] = [],
        uses = new Map<Edge, number>(),
        requests = new Map<number, number>();
      for (const m of targets) {
        if (room(m) <= EPS) continue;
        const path = route(m, from);
        if (!path) continue;
        paths.push(path);
        for (const e of path.edges) uses.set(e, (uses.get(e) ?? 0) + 1);
        requests.set(path.from.id, (requests.get(path.from.id) ?? 0) + 1);
      }
      if (!paths.length) return;
      // Compute all allocations before spending any shared capacity.
      const amounts = paths.map((p) => {
        let n = Math.min(room(p.to), stock.get(p.from.id)! / requests.get(p.from.id)!);
        for (const e of p.edges) n = Math.min(n, e.left / uses.get(e)!);
        return n;
      });
      paths.forEach(({ from: a, to: b, edges }, i) => {
        const n = amounts[i]!;
        stock.set(a.id, stock.get(a.id)! - n);
        fill(a, -n);
        fill(b, n);
        if (a.type === "fluid_tank") tanks.set(a, (tanks.get(a) ?? 0) - n);
        if (b.type === "fluid_tank") tanks.set(b, (tanks.get(b) ?? 0) + n);
        for (const e of edges) {
          e.left -= n;
          flows.set(e.id, (flows.get(e.id) ?? 0) + n / dt);
        }
      });
    }
  }
  serve(sources, sinks);
  serve(buffers, sinks);
  serve(sources, [...buffers.values()]);
  return { flows, tanks };
}
