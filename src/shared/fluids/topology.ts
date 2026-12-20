import { MACHINES } from "../data/machines";
import { limit } from "../hydraulics/lines";
import type { MachineState, PipeState } from "../net/protocol";
import type { FluidKind } from "./kinds";
import type { FluidLink } from "./ports";
import { laneOf, lanesOf, type Tap, tapOf } from "./taps";

/**
 * The pipe circuits of a room. A node is one lane of flanges of one machine (a tank's flanges are one node, each
 * flange of a refinery its own); a pipe joins two nodes both ways, a valve or a pressure pump joins two nodes of its
 * own piece one way. Everything joined is one circuit of one fluid. Worked out again only when a pipe or a machine
 * is added or removed, never per tick.
 */
export interface Edge {
  a: number;
  b: number;
  /** A pipe's id; left out for the inside of a valve, a pump or a distributor. */
  pipe?: number;
  /** Inside a piece: fluid goes from `a` to `b` only. */
  link?: FluidLink;
  owner?: number;
  /** Litres it may still carry this tick (the flow engine's own). */
  left: number;
  /** Litres per second it carries at most (pipes: by grade; links: set each tick). */
  cap: number;
}
export interface Circuit {
  nodes: number[];
  edges: Edge[];
  pipes: PipeState[];
  /** The edges at each node. */
  at: Map<number, Edge[]>;
}

/** Lanes per machine in a node key (a pipe rack has three, a distributor four). */
const LANES = 8;
export const nodeKey = (id: number, lane: number) => id * LANES + lane;
export const nodeMachine = (key: number) => Math.floor(key / LANES);
export const nodeLane = (key: number) => key % LANES;

type Wet = ReadonlyMap<number, MachineState>;
const piped = (m: MachineState) => MACHINES[m.type].pipeLinks > 0;

export function circuits(machines: Wet, pipes: Iterable<PipeState>): Circuit[] {
  const parent = new Map<number, number>();
  const find = (x: number): number => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r) ?? r;
    parent.set(x, r);
    return r;
  };
  const edges: Edge[] = [];
  for (const m of machines.values()) {
    if (!piped(m)) continue;
    for (const lane of lanesOf(m.type)) parent.set(nodeKey(m.id, lane), nodeKey(m.id, lane));
    for (const link of MACHINES[m.type].links ?? [])
      edges.push({ a: nodeKey(m.id, link.from), b: nodeKey(m.id, link.to), link, owner: m.id, left: 0, cap: 0 });
  }
  const lines: PipeState[] = [];
  for (const p of pipes) {
    const [ma, mb] = [machines.get(p.a), machines.get(p.b)];
    if (!ma || !mb || !piped(ma) || !piped(mb)) continue;
    const [a, b] = [nodeKey(p.a, laneOf(ma.type, p.aSlot)), nodeKey(p.b, laneOf(mb.type, p.bSlot))];
    if (!parent.has(a) || !parent.has(b)) continue;
    edges.push({ a, b, pipe: p.id, left: 0, cap: limit(p.grade) });
    lines.push(p);
  }
  for (const e of edges) parent.set(find(e.a), find(e.b));
  const byRoot = new Map<number, Circuit>();
  const of = (node: number) => {
    const root = find(node);
    const known = byRoot.get(root);
    if (known) return known;
    const c: Circuit = { nodes: [], edges: [], pipes: [], at: new Map() };
    byRoot.set(root, c);
    return c;
  };
  for (const node of parent.keys()) of(node).nodes.push(node);
  const byId = new Map(lines.map((p) => [p.id, p]));
  for (const e of edges) {
    const c = of(e.a);
    c.edges.push(e);
    if (e.pipe !== undefined) c.pipes.push(byId.get(e.pipe) as PipeState);
    for (const node of [e.a, e.b]) {
      const row = c.at.get(node);
      if (row) row.push(e);
      else c.at.set(node, [e]);
    }
  }
  return [...byRoot.values()];
}

/** The taps of a circuit as its machines stand now (recipes and modes change what a flange does). */
export function tapsOf(c: Circuit, machines: Wet): Tap[] {
  const out: Tap[] = [];
  for (const node of c.nodes) {
    const m = machines.get(nodeMachine(node));
    if (m) out.push(tapOf(m, nodeLane(node)));
  }
  return out;
}

/** Who decides a circuit's fluid first: what gives it out, then what holds it, then what takes it. */
const RANK = { source: 0, buffer: 1, sink: 2, none: 3 } as const;
export function circuitFluid(taps: Iterable<Tap>): FluidKind | null {
  let best: FluidKind | null = null;
  let rank = 4;
  for (const t of taps) {
    const r = RANK[t.role];
    if (t.fluid && r < rank) [best, rank] = [t.fluid, r];
  }
  return best;
}
