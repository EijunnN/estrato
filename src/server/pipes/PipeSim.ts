import { MACHINES } from "../../shared/data/machines";
import type { Grade, Slots } from "../../shared/hydraulics/lines";
import type { MachineState, PipeState } from "../../shared/net/protocol";
import { groupFluid } from "../../shared/refining/fluidNet";
import type { RouteStyle } from "../../shared/routing/route";
import { networks } from "../../shared/rules/network";
import type { MachineSim } from "../machines/MachineSim";
import { distributeCooling } from "../physics/thermal";
import { dispatch } from "./dispatch";

/** Seconds between pipe broadcasts (only pipes whose flow or fluid changed). */
const FLUSH = 0.5;

/**
 * Pipes and the fluid they carry. Everything joined by pipes is one network of one fluid, water or gas (the first
 * machine that gives or takes one decides; checkPipe never lets two meet): each tick its sources' fluid goes to its
 * sinks, tanks smoothing the difference (dispatch.ts), and each pipe of the network shows that flow (L/s) and which
 * fluid it is. Pumps and collectors fill their buffer only while powered and while it has room, so a network with full
 * boilers and tanks lets them idle. A tank takes the fluid of the network that first fills it.
 */
export class PipeSim {
  readonly all = new Map<number, PipeState>();
  private readonly dirty = new Set<number>();
  private nextId = 1;
  private flushIn = 0;

  constructor(private readonly machines: MachineSim) {}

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
    return p;
  }

  remove(id: number) {
    this.all.delete(id);
    this.dirty.delete(id);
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
  }

  /** Move fluid for `dt`; returns the pipes to broadcast (batched, only those whose flow or fluid changed). */
  tick(dt: number): PipeState[] {
    const wet = [...this.machines.all.values()].filter((m) => MACHINES[m.type].pipeLinks > 0);
    const byId = new Map(wet.map((m) => [m.id, m]));
    const outgoing = new Map<number, PipeState[]>();
    for (const line of this.all.values()) {
      const list = outgoing.get(line.a) ?? [];
      list.push(line);
      outgoing.set(line.a, list);
    }
    for (const ids of networks(byId.keys(), this.all.values())) {
      const members = ids.map((id) => byId.get(id)).filter((m): m is MachineState => !!m);
      const kind = groupFluid(members);
      const lines = ids.flatMap((id) => outgoing.get(id) ?? []);
      const flows = kind && dt > 0 ? this.network(members, kind, dt, lines) : undefined;
      for (const p of lines) {
        const flow = flows?.get(p.id) ?? 0;
        if (Math.abs(p.flow - flow) > 0.2 || (p.flow === 0) !== (flow === 0) || (p.fluid ?? null) !== kind) {
          p.flow = flow;
          p.fluid = kind;
          this.dirty.add(p.id);
        }
      }
    }
    this.flushIn -= dt;
    if (this.flushIn > 0 || !this.dirty.size) return [];
    this.flushIn = FLUSH;
    const out = [...this.dirty].map((id) => this.all.get(id)).filter((p): p is PipeState => !!p);
    this.dirty.clear();
    return out;
  }

  /** Move one network's fluid; returns the flow (L/s). Tanks adopt the fluid they take and show their rate. */
  private network(members: MachineState[], kind: "water" | "gas", dt: number, lines: PipeState[]) {
    if (kind === "water") distributeCooling(members, (id) => this.machines.touch(id));
    const move = dispatch(members, lines, kind, dt, (m, l) => this.fill(m, l));
    for (const t of members.filter((m) => m.type === "fluid_tank")) {
      const rate = Math.round(((move.tanks.get(t) ?? 0) / dt) * 10) / 10;
      if ((move.tanks.get(t) ?? 0) > 0 && t.fluid !== kind) {
        t.fluid = kind;
        this.machines.touch(t.id);
      }
      if (Math.abs((t.flow ?? 0) - rate) >= 0.2 || (rate === 0) !== !t.flow) {
        t.flow = rate;
        this.machines.touch(t.id);
      }
    }
    return move.flows;
  }

  private fill(m: MachineState, litres: number) {
    const before = Math.floor(m.water);
    m.water = Math.max(0, m.water + litres);
    if (Math.floor(m.water) !== before) this.machines.touch(m.id);
  }
}
