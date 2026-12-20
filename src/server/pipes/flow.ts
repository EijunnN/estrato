import type { FluidKind } from "../../shared/fluids/kinds";
import { carries, gives, headOf, pour, room, type Tap } from "../../shared/fluids/taps";
import { type Circuit, type Edge, nodeKey } from "../../shared/fluids/topology";
import type { MachineState } from "../../shared/net/protocol";

const EPS = 1e-8;
type Route = { from: Tap; to: Tap; edges: Array<[Edge, number]>; rank: number };

/** What the engine asks of its caller: how much a valve or pump lets through, which flanges are out of pressure. */
export interface FlowIO {
  /** Litres per second through the inside of a piece (a valve's setting, a pump's capacity). */
  linkCap(e: Edge): number;
  /**
   * Pressure, for circuits it limits: how high each node's flange stands, and how high a powered pump lifts what
   * crosses it (0: it only lets it through). Left out: fluid goes wherever its pipes go.
   */
  height?(node: number): number;
  lift?(e: Edge): number;
  /** Add litres at a tap (negative: take). Left out: straight into the machine. */
  pour?(t: Tap, kind: FluidKind, litres: number): void;
}
export interface Moved {
  /** Litres per second through each pipe, positive from its `a` end to its `b` end. */
  flows: Map<number, number>;
  /** Net litres each tank took (negative: gave). */
  tanks: Map<MachineState, number>;
  /** Litres that left the sources and tanks. */
  litres: number;
}

/**
 * One circuit of one fluid for `dt`: each line has a litre budget for the tick; what the sources hold goes to the
 * sinks, tanks then give what the sinks still lack and take what the sources have left, and a tank fills another
 * only through a one-way piece (a valve, a pump, a distributor). Requests through the same
 * bottleneck share it; a distributor's outlets are served in order; nothing passes a valve backwards nor climbs
 * above what its source and the pumps on its way can push. Deterministic: same circuit, same result.
 */
export function runCircuit(c: Circuit, taps: Tap[], kind: FluidKind, dt: number, io: FlowIO): Moved {
  const flows = new Map<number, number>();
  const tanks = new Map<MachineState, number>();
  const taken = new Map<Tap, number>();
  const put = io.pour ?? pour;
  let litres = 0;
  for (const e of c.edges) e.left = dt * (e.link ? io.linkCap(e) : e.cap);
  const sources = new Map<number, Tap>();
  const buffers = new Map<number, Tap>();
  const sinks: Tap[] = [];
  const stock = new Map<number, number>();
  for (const t of taps) {
    if (!carries(t, kind)) continue;
    const node = nodeKey(t.m.id, t.lane);
    if (t.role === "sink") sinks.push(t);
    else {
      (t.role === "buffer" ? buffers : sources).set(node, t);
      stock.set(node, gives(t, kind, dt));
    }
  }
  const free = (t: Tap) => room(t, kind, dt, taken.get(t) ?? 0);

  /**
   * The nearest source with stock that can push its fluid all the way to `to`: back from the sink, `need` is the
   * highest flange on the way so far; a powered pump that lifts that high resets it to its own inlet.
   */
  function route(to: Tap, from: Map<number, Tap>, oneWay = false): Route | undefined {
    const start = nodeKey(to.m.id, to.lane);
    const h = io.height;
    const queue = [start];
    const prev = new Map<number, Edge>();
    const need = new Map<number, number>([[start, h?.(start) ?? 0]]);
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i]!;
      const above = need.get(id) ?? 0;
      for (const e of c.at.get(id) ?? []) {
        if (e.link && e.b !== id) continue; // a link runs from a to b: going back from the sink, enter at b
        const k = e.a === id ? e.b : e.a;
        if (e.left < EPS || k === start) continue;
        const here = h?.(k) ?? 0;
        const lifted = h && e.link?.lift && here + (io.lift?.(e) ?? 0) >= above;
        const asks = lifted ? here : Math.max(above, here);
        if (prev.has(k) && (need.get(k) ?? 0) <= asks) continue;
        prev.set(k, e);
        need.set(k, asks);
        const tap = from.get(k);
        if (tap && tap !== to && (stock.get(k) ?? 0) > EPS && (!h || here + headOf(tap) >= asks - 1e-6)) {
          const edges: Route["edges"] = [];
          let rank = 0;
          let links = 0;
          for (let j = k; j !== start && edges.length <= c.edges.length; ) {
            const step = prev.get(j)!;
            edges.push([step, step.a === j ? 1 : -1]);
            rank = Math.max(rank, step.link?.rank ?? 0);
            if (step.link) links++;
            j = step.a === j ? step.b : step.a;
          }
          if (links || !oneWay) return { from: tap, to, edges, rank };
        }
        queue.push(k);
      }
    }
  }

  function serve(from: Map<number, Tap>, targets: Tap[], oneWay = false) {
    if (!from.size || !targets.length) return;
    for (;;) {
      let found: Route[] = [];
      for (const t of targets) {
        if (free(t) <= EPS) continue;
        const path = route(t, from, oneWay);
        if (path) found.push(path);
      }
      if (!found.length) return;
      // A distributor's first outlet takes all it can before the next one gets anything.
      const first = Math.min(...found.map((p) => p.rank));
      found = found.filter((p) => p.rank === first);
      const uses = new Map<Edge, number>();
      const asks = new Map<Tap, number>();
      for (const p of found) {
        for (const [e] of p.edges) uses.set(e, (uses.get(e) ?? 0) + 1);
        asks.set(p.from, (asks.get(p.from) ?? 0) + 1);
      }
      // Work every share out before spending any of what they share.
      const amounts = found.map((p) => {
        let n = Math.min(free(p.to), stock.get(nodeKey(p.from.m.id, p.from.lane))! / asks.get(p.from)!);
        for (const [e] of p.edges) n = Math.min(n, e.left / uses.get(e)!);
        return n;
      });
      found.forEach(({ from: a, to: b, edges }, i) => {
        const n = amounts[i]!;
        const node = nodeKey(a.m.id, a.lane);
        stock.set(node, stock.get(node)! - n);
        put(a, kind, -n);
        put(b, kind, n);
        litres += n;
        taken.set(b, (taken.get(b) ?? 0) + n);
        if (a.role === "buffer") tanks.set(a.m, (tanks.get(a.m) ?? 0) - n);
        if (b.role === "buffer") tanks.set(b.m, (tanks.get(b.m) ?? 0) + n);
        for (const [e, sign] of edges) {
          e.left -= n;
          if (e.pipe !== undefined) flows.set(e.pipe, (flows.get(e.pipe) ?? 0) + (sign * n) / dt);
        }
      });
    }
  }
  serve(sources, sinks);
  serve(buffers, sinks);
  serve(sources, [...buffers.values()]);
  // Tank to tank only through a valve, a pump or a distributor: its one way tells which tank feeds which.
  if (c.edges.some((e) => e.link)) serve(buffers, [...buffers.values()], true);
  return { flows, tanks, litres };
}

/** The flow through a fitting (L/s): the most any pipe on it carries. */
export function through(c: Circuit, m: MachineState, flows: Map<number, number>) {
  let most = 0;
  for (const p of c.pipes) if (p.a === m.id || p.b === m.id) most = Math.max(most, Math.abs(flows.get(p.id) ?? 0));
  return Math.round(most * 10) / 10;
}

/** What the inside of a piece lets through (L/s): a valve its setting, a pump its capacity. */
export function linkCap(e: Edge, machines: ReadonlyMap<number, MachineState>) {
  const m = machines.get(e.owner ?? -1);
  if (m?.type === "flow_valve" && m.limit) return m.limit / 60;
  return e.link?.cap ?? Number.POSITIVE_INFINITY;
}
