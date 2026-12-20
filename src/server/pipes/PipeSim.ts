import type { FluidKind } from "../../shared/fluids/kinds";
import { liftOf, pressureOf } from "../../shared/fluids/pressure";
import { level, pour, type Tap } from "../../shared/fluids/taps";
import {
  type Circuit,
  circuitFluid,
  circuits,
  type Edge,
  nodeKey,
  nodeMachine,
  tapsOf,
} from "../../shared/fluids/topology";
import type { Grade, Slots } from "../../shared/hydraulics/lines";
import type { MachineState, PipeState } from "../../shared/net/protocol";
import { isFitting } from "../../shared/petro/types";
import { isLab } from "../../shared/physics/catalog";
import type { RouteStyle } from "../../shared/routing/route";
import type { MachineSim } from "../machines/MachineSim";
import { distributeCooling } from "../physics/thermal";
import { linkCap, runCircuit, through } from "./flow";

/** Seconds between pipe broadcasts (only pipes whose flow or fluid changed). */
const FLUSH = 0.5;

/**
 * Pipes and the fluid they carry. Flanges joined by pipes are one circuit of one fluid (what gives or takes one
 * decides; checkPipe never lets two meet), and a machine with several flanges is on several circuits at once
 * (fluids/topology.ts): each tick a circuit's sources feed its sinks, tanks smoothing the difference (flow.ts), and
 * each pipe shows its flow (L/s), its direction and its fluid. The circuits are worked out again only when a pipe or
 * a machine comes or goes. A tank takes the fluid of the circuit that first fills it.
 */
export class PipeSim {
  readonly all = new Map<number, PipeState>();
  private readonly dirty = new Set<number>();
  private nextId = 1;
  private flushIn = 0;
  private nets: Circuit[] | null = null;
  private short = new Set<number>();
  private wasShort = new Set<number>();
  private seen = -1;
  /** Fluid that reached the sinks since the room last asked (L, by kind): what the industry counts as produced. */
  readonly moved = new Map<FluidKind, number>();

  /** `ground`: the height a machine stands at (left out: its foundation's, or 0). */
  constructor(
    private readonly machines: MachineSim,
    private readonly ground: (m: MachineState) => number = (m) => m.y ?? 0,
  ) {}

  add(
    a: number,
    b: number,
    length: number,
    cost: number,
    style?: RouteStyle,
    grade: Grade = 1,
    slots: Slots = {},
  ): PipeState {
    const p: PipeState = {
      id: this.nextId++,
      ...(grade > 1 ? { grade } : {}),
      ...(slots.aSlot !== undefined ? { aSlot: slots.aSlot } : {}),
      ...(slots.bSlot !== undefined ? { bSlot: slots.bSlot } : {}),
      a,
      b,
      length,
      cost,
      flow: 0,
      fluid: null,
      ...(style === "straight" ? { style } : {}),
    };
    this.all.set(p.id, p);
    this.nets = null;
    return p;
  }

  remove(id: number) {
    this.all.delete(id);
    this.dirty.delete(id);
    this.nets = null;
  }

  /** Pipes with an end on machine `id`. */
  of(id: number): PipeState[] {
    return [...this.all.values()].filter((p) => p.a === id || p.b === id);
  }

  list(): PipeState[] {
    return [...this.all.values()];
  }

  save(): { pipes: PipeState[]; next: number } {
    return { pipes: this.list(), next: this.nextId };
  }

  /** Restore a save (pipes before v13 carry no fluid: the first tick works it out). */
  load(pipes: PipeState[], next: number) {
    for (const p of pipes) this.all.set(p.id, { ...p, flow: 0, fluid: p.fluid ?? null });
    this.nextId = Math.max(next, Math.max(0, ...this.all.keys()) + 1);
    this.nets = null;
  }

  /** The circuits as they stand (worked out again after a pipe or a machine came or went). */
  circuits(): Circuit[] {
    if (!this.nets || this.seen !== this.machines.rev) {
      // A machine with no pipe moves nothing; a lab alone still has to hear that its cooling loop is gone.
      const lab = (node: number) => isLab(this.machines.all.get(nodeMachine(node))?.type ?? "pole");
      this.nets = circuits(this.machines.all, this.all.values()).filter((c) => c.edges.length > 0 || c.nodes.some(lab));
      this.seen = this.machines.rev;
    }
    return this.nets;
  }

  /** Move fluid for `dt`; returns the pipes to broadcast (batched, only those whose flow or fluid changed). */
  tick(dt: number): PipeState[] {
    const all = this.machines.all;
    for (const c of this.circuits()) {
      const taps = tapsOf(c, all);
      const kind = circuitFluid(taps);
      const flows = kind && dt > 0 ? this.run(c, taps, kind, dt) : undefined;
      for (const p of c.pipes) {
        const signed = flows?.get(p.id) ?? 0;
        const flow = Math.abs(signed);
        const rev = signed < 0;
        const same = Math.abs(p.flow - flow) <= 0.2 && (p.flow === 0) === (flow === 0);
        if (same && (p.fluid ?? null) === kind && (flow === 0 || !!p.rev === rev)) continue;
        p.flow = flow;
        p.fluid = kind;
        if (rev) p.rev = true;
        else delete p.rev;
        this.dirty.add(p.id);
      }
    }
    if (dt > 0) this.flagDry();
    this.flushIn -= dt;
    if (this.flushIn > 0 || !this.dirty.size) return [];
    this.flushIn = FLUSH;
    const out = [...this.dirty].map((id) => this.all.get(id)).filter((p): p is PipeState => !!p);
    this.dirty.clear();
    return out;
  }

  /** Move one circuit's fluid; returns each pipe's flow (L/s). Tanks adopt what they take; fittings show their flow. */
  private run(c: Circuit, taps: Tap[], kind: FluidKind, dt: number) {
    const all = this.machines.all;
    if (kind === "water") distributeCooling([...new Set(taps.map((t) => t.m))], (id) => this.machines.touch(id));
    const pressure = pressureOf(c, taps, all, this.ground, dt);
    const dry = pressure?.dry;
    const move = runCircuit(c, taps, kind, dt, {
      ...(pressure ? { height: pressure.height, lift: (e: Edge) => liftOf(e, all) } : {}),
      linkCap: (e) => linkCap(e, all),
      pour: (t, k, litres) => this.pour(t, k, litres),
    });
    for (const t of taps) {
      const m = t.m;
      if (t.role !== "source" && dry?.has(nodeKey(m.id, t.lane))) this.short.add(m.id);
      if (t.role !== "buffer" && !isFitting(m.type)) continue;
      const got = move.tanks.get(m) ?? 0;
      const rate = isFitting(m.type) ? through(c, m, move.flows) : Math.round((got / dt) * 10) / 10;
      const adopts = (got > 0 || (isFitting(m.type) && rate > 0)) && m.fluid !== kind;
      if (adopts) m.fluid = kind;
      if (adopts || Math.abs((m.flow ?? 0) - rate) >= 0.2 || (rate === 0) !== !m.flow) {
        m.flow = rate;
        this.machines.touch(m.id);
      }
    }
    if (move.litres > 0) this.moved.set(kind, (this.moved.get(kind) ?? 0) + move.litres);
    return move.flows;
  }

  /** Flag the machines with a flange above their circuit's pressure, and clear those that got it back. */
  private flagDry() {
    for (const id of new Set([...this.short, ...this.wasShort])) {
      const m = this.machines.all.get(id);
      if (!m || !!m.dry === this.short.has(id)) continue;
      if (this.short.has(id)) m.dry = true;
      else delete m.dry;
      this.machines.touch(id);
    }
    this.wasShort = this.short;
    this.short = new Set();
  }

  private pour(t: Tap, kind: FluidKind, litres: number) {
    const before = Math.floor(level(t, kind));
    pour(t, kind, litres);
    if (Math.floor(level(t, kind)) !== before) this.machines.touch(t.m.id);
  }
}
