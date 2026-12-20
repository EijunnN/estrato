import { MACHINES } from "../data/machines";
import type { MachineState } from "../net/protocol";
import { headOf, type Tap } from "./taps";
import { type Circuit, type Edge, nodeKey, nodeMachine } from "./topology";

/**
 * Pressure, kept simple: every source and every tank with something in it pushes its fluid `head` metres above
 * itself, a powered pressure pump lifts what reaches it `lift` metres above itself, and fluid never enters a flange
 * standing higher than that (the flow engine checks it source by source). The pumps, collectors and tanks older
 * than this rule push without limit, so every circuit built before it works as it did. Returns the flanges nothing
 * else in a circuit with a source could ever fill (too high, or behind a valve the wrong way round): what their
 * machines report as "no pressure".
 */
export function dryNodes(
  c: Circuit,
  taps: Tap[],
  machines: ReadonlyMap<number, MachineState>,
  height: (node: number) => number,
): Set<number> {
  const dry = new Set<number>();
  if (!taps.some((t) => t.role === "source")) return dry;
  /** The two highest pushes that reach each node, from different taps: [ceiling, the node it comes from]. */
  const best = new Map<number, Array<[number, number]>>();
  const queue: number[] = [];
  const raise = (node: number, to: number, from: number) => {
    const row = best.get(node) ?? [];
    const mine = row.find((r) => r[1] === from);
    if (mine ? mine[0] >= to : row.length > 1 && row[1]![0] >= to) return;
    const next = [...row.filter((r) => r[1] !== from), [to, from] as [number, number]].sort((x, y) => y[0] - x[0]);
    best.set(node, next.slice(0, 2));
    queue.push(node);
  };
  for (const t of taps) {
    const node = nodeKey(t.m.id, t.lane);
    if (t.role === "source" || (t.role === "buffer" && t.m.water > 0)) raise(node, height(node) + headOf(t), node);
  }
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i]!;
    for (const [top, from] of best.get(node) ?? []) {
      if (height(node) > top + 1e-6) continue; // this push never gets up here: it goes no further
      for (const e of c.at.get(node) ?? []) {
        if (e.link && e.a !== node) continue; // a link runs one way
        const next = e.a === node ? e.b : e.a;
        raise(next, Math.max(top, liftOf(e, machines) ? height(next) + liftOf(e, machines) : 0), from);
      }
    }
  }
  // A tank's own push does not fill it: what counts is the highest push that comes from anything else.
  for (const node of c.nodes) {
    const other = (best.get(node) ?? []).find((r) => r[1] !== node);
    if (height(node) > (other?.[0] ?? Number.NEGATIVE_INFINITY) + 1e-6) dry.add(node);
  }
  return dry;
}

/** How far a pressure pump lifts what crosses it now (m): its figure while it has power and is not paused, else 0. */
export function liftOf(e: Edge, machines: ReadonlyMap<number, MachineState>): number {
  const m = e.link?.lift ? machines.get(e.owner ?? -1) : undefined;
  return m?.powered && !m.standby ? (e.link?.lift ?? 0) : 0;
}

/** A circuit where nothing limits pressure (no new source, no fitting): nothing in it can be dry. */
export const unbounded = (c: Circuit, taps: Tap[]) =>
  !c.edges.some((e) => e.link) &&
  taps.every((t) => (t.role !== "source" && t.role !== "buffer") || !MACHINES[t.m.type].head);

/** Height of a node's flange (m): where its machine stands plus the flange's own height. */
export function nodeHeight(machines: ReadonlyMap<number, MachineState>, ground: (m: MachineState) => number) {
  return (node: number) => {
    const m = machines.get(nodeMachine(node));
    if (!m) return 0;
    const def = MACHINES[m.type];
    const lane = node % 8;
    const port = def.fluidPorts?.find((p, i) => (p.lane ?? i) === lane) ?? def.pipePort;
    return ground(m) + (port?.y ?? 0);
  };
}

/** How often a circuit's unreachable flanges are worked out again (s): they only change with power or a tank's first litre. */
const DRY_EVERY = 0.5;
interface Pressure {
  height(node: number): number;
  dry: Set<number>;
  due: number;
}
const known = new WeakMap<Circuit, Pressure>();

/**
 * A circuit's pressure for this tick, or undefined where nothing limits it: each flange's height (measured once: a
 * circuit is rebuilt when a machine or a pipe comes or goes) and the flanges out of reach (refreshed twice a second).
 */
export function pressureOf(
  c: Circuit,
  taps: Tap[],
  machines: ReadonlyMap<number, MachineState>,
  ground: (m: MachineState) => number,
  dt: number,
): Pressure | undefined {
  if (unbounded(c, taps)) return undefined;
  let p = known.get(c);
  if (!p) {
    const measure = nodeHeight(machines, ground);
    const heights = new Map<number, number>(c.nodes.map((n) => [n, measure(n)]));
    p = { height: (node) => heights.get(node) ?? 0, dry: new Set(), due: 0 };
    known.set(c, p);
  }
  p.due -= dt;
  if (p.due <= 0) {
    p.due = DRY_EVERY;
    p.dry = dryNodes(c, taps, machines, p.height);
  }
  return p;
}
