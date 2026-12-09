import { MACHINES } from "../../shared/data/machines";
import type { MachineState, PipeState } from "../../shared/net/protocol";
import { networks } from "../../shared/rules/network";
import type { MachineSim } from "../machines/MachineSim";

/** Water leaves a network's pumps at most this many times their pumping rate (they can empty a full buffer). */
const SURGE = 2;
/** Seconds between pipe broadcasts (only pipes whose flow changed). */
const FLUSH = 0.5;

/**
 * Water pipes and the water they carry. Everything joined by pipes is one
 * network: each tick the water its pumps have ready goes to its turbines'
 * boilers, shared evenly among those with room; each pipe of the network then
 * shows that flow (L/s). Pumps fill their buffer only while powered and while
 * it has room, so a network with full boilers lets its pumps idle.
 */
export class PipeSim {
  readonly all = new Map<number, PipeState>();
  private readonly dirty = new Set<number>();
  private nextId = 1;
  private flushIn = 0;

  constructor(private readonly machines: MachineSim) {}

  add(a: number, b: number, length: number, cost: number): PipeState {
    const p: PipeState = { id: this.nextId++, a, b, length, cost, flow: 0 };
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

  load(pipes: PipeState[], next: number) {
    for (const p of pipes) this.all.set(p.id, { ...p, flow: 0 });
    this.nextId = Math.max(next, Math.max(0, ...this.all.keys()) + 1);
  }

  /** Move water for `dt`; returns the pipes to broadcast (batched, only those whose flow changed). */
  tick(dt: number): PipeState[] {
    const wet = [...this.machines.all.values()].filter((m) => MACHINES[m.type].pipeLinks > 0);
    const byId = new Map(wet.map((m) => [m.id, m]));
    for (const ids of networks(byId.keys(), this.all.values())) {
      const members = ids.map((id) => byId.get(id)).filter((m): m is MachineState => !!m);
      const flow = this.network(members, dt);
      for (const p of this.all.values()) {
        if (!byId.has(p.a) || !ids.includes(p.a)) continue;
        if (Math.abs(p.flow - flow) > 0.2 || (p.flow === 0) !== (flow === 0)) {
          p.flow = flow;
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

  /** Share one network's pumped water among its turbines; returns the flow (L/s). */
  private network(members: MachineState[], dt: number): number {
    const pumps = members.filter((m) => m.type === "pump");
    const boilers = members.filter((m) => MACHINES[m.type].tank > 0);
    if (!pumps.length || !boilers.length || dt <= 0) return 0;
    const ready = pumps.reduce((l, m) => l + m.water, 0);
    const surge = pumps.reduce((l, m) => l + MACHINES[m.type].rate * SURGE * dt, 0);
    let left = Math.min(ready, surge);
    // Even shares; a boiler with less room than its share takes what fits and the rest goes round again.
    let open = boilers.filter((m) => m.water < MACHINES[m.type].tank);
    while (left > 1e-6 && open.length) {
      const share = left / open.length;
      for (const m of open) {
        const take = Math.min(share, MACHINES[m.type].tank - m.water);
        this.fill(m, take);
        left -= take;
      }
      open = open.filter((m) => m.water < MACHINES[m.type].tank - 1e-6);
    }
    const sent = Math.min(ready, surge) - left;
    // Draw what was sent from the pumps, each in proportion to what it had.
    for (const m of pumps) this.fill(m, ready > 0 ? -sent * (m.water / ready) : 0);
    return sent / dt;
  }

  private fill(m: MachineState, litres: number) {
    const before = Math.floor(m.water);
    m.water = Math.max(0, m.water + litres);
    if (Math.floor(m.water) !== before) this.machines.touch(m.id);
  }
}
