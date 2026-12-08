import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINES, type MachineType } from "../../shared/data/machines";
import type { CableState, MachineState } from "../../shared/net/protocol";
import { networks } from "../../shared/rules/network";

/** Burn order: cheap fuel first, logs last. */
const FUELS: ItemId[] = ["branches", "logs"];

/**
 * Placed machines, the cables between them and their simulation. Everything
 * joined by cables is one network: its generators with fuel pool their output,
 * its extractors share it (all slow down evenly when there is not enough), each
 * generator burns fuel in proportion to its part of the load, and poles show
 * whether their line carries power. Changes are batched and flushed a few
 * times per second.
 */
export class MachineSim {
  readonly all = new Map<number, MachineState>();
  readonly cables = new Map<number, CableState>();
  private readonly dirty = new Set<number>();
  private groups: number[][] | null = null;
  private nextId = 1;
  private nextCable = 1;
  private flushIn = 0;

  add(type: MachineType, x: number, z: number, rot: number, hue: number, node: number | null): MachineState {
    const m: MachineState = {
      id: this.nextId++,
      type,
      x,
      z,
      rot,
      hue,
      node,
      stored: 0,
      fuel: {},
      burn: 0,
      working: false,
      powered: false,
      load: 0,
    };
    this.all.set(m.id, m);
    this.dirty.add(m.id);
    this.groups = null;
    return m;
  }

  /** Remove a machine (its cables must be removed first). */
  remove(id: number) {
    this.all.delete(id);
    this.dirty.delete(id);
    this.groups = null;
  }

  addCable(a: number, b: number, cost: number): CableState {
    const c: CableState = { id: this.nextCable++, a, b, cost };
    this.cables.set(c.id, c);
    this.groups = null;
    return c;
  }

  removeCable(id: number): CableState | undefined {
    const c = this.cables.get(id);
    if (!c) return undefined;
    this.cables.delete(id);
    this.groups = null;
    return c;
  }

  cablesOf(id: number): CableState[] {
    return [...this.cables.values()].filter((c) => c.a === id || c.b === id);
  }

  save(): { machines: MachineState[]; cables: CableState[]; next: { machine: number; cable: number } } {
    return {
      machines: [...this.all.values()],
      cables: [...this.cables.values()],
      next: { machine: this.nextId, cable: this.nextCable },
    };
  }

  load(s: ReturnType<MachineSim["save"]>) {
    for (const m of s.machines) this.all.set(m.id, m);
    for (const c of s.cables) this.cables.set(c.id, c);
    const top = (ids: Iterable<number>) => Math.max(0, ...ids) + 1;
    this.nextId = Math.max(s.next.machine, top(this.all.keys()));
    this.nextCable = Math.max(s.next.cable, top(this.cables.keys()));
    this.groups = null;
  }

  touch(id: number) {
    this.dirty.add(id);
  }

  fuelCount(m: MachineState): number {
    return FUELS.reduce((n, f) => n + (m.fuel[f] ?? 0), 0);
  }

  /** Advance the simulation; returns machines to broadcast (batched). */
  tick(dt: number): MachineState[] {
    this.groups ??= networks(this.all.keys(), this.cables.values());
    for (const ids of this.groups)
      this.network(
        ids.map((id) => this.all.get(id)).filter((m) => !!m),
        dt,
      );
    this.flushIn -= dt;
    if (this.flushIn > 0 || !this.dirty.size) return [];
    this.flushIn = 0.4;
    const out = [...this.dirty].map((id) => this.all.get(id)).filter((m): m is MachineState => !!m);
    this.dirty.clear();
    return out;
  }

  private network(members: MachineState[], dt: number) {
    const gens = members.filter((m) => m.type === "generator");
    const extractors = members.filter((m) => m.type === "extractor");
    const wanting = extractors.filter((m) => m.stored < MACHINES.extractor.capacity);
    const demand = wanting.length * MACHINES.extractor.drawKW;
    // Light the next fuel item where needed, then pool what the fueled generators can give.
    const fueled = gens.filter((g) => this.refuel(g, demand > 0));
    const capacity = fueled.length * MACHINES.generator.outputKW;
    const supply = Math.min(demand, capacity);
    for (const g of gens) {
      const part = fueled.includes(g) && capacity > 0 ? supply * (MACHINES.generator.outputKW / capacity) : 0;
      const before = Math.round(g.burn);
      if (part > 0) g.burn = Math.max(0, g.burn - (part / 1000) * dt);
      if (Math.round(g.burn) !== before) this.dirty.add(g.id);
      const load = part / MACHINES.generator.outputKW;
      if (Math.abs(load - g.load) > 0.04 || (load === 0) !== (g.load === 0)) this.set(g, "load", load);
      this.set(g, "powered", fueled.includes(g));
      this.set(g, "working", part > 0);
    }
    const factor = capacity > 0 ? (demand > 0 ? supply / demand : 0) : -1;
    for (const m of extractors) {
      const working = factor > 0 && m.stored < MACHINES.extractor.capacity;
      this.set(m, "powered", factor >= 0);
      this.set(m, "working", working);
      if (!working) continue;
      const before = Math.floor(m.stored);
      m.stored = Math.min(MACHINES.extractor.capacity, m.stored + MACHINES.extractor.rate * factor * dt);
      if (Math.floor(m.stored) !== before) this.dirty.add(m.id);
    }
    for (const m of members) {
      if (m.type !== "pole") continue;
      this.set(m, "powered", capacity > 0);
      this.set(m, "working", supply > 0);
    }
  }

  /** Make sure a generator has something burning if there is demand; true if it has fuel. */
  private refuel(g: MachineState, demand: boolean): boolean {
    if (g.burn <= 0 && demand) {
      const next = FUELS.find((f) => (g.fuel[f] ?? 0) > 0);
      if (next) {
        g.fuel[next] = (g.fuel[next] ?? 0) - 1;
        g.burn = ITEMS[next].fuelMJ ?? 0;
        this.dirty.add(g.id);
      }
    }
    return g.burn > 0 || this.fuelCount(g) > 0;
  }

  private set<K extends "powered" | "working" | "load">(m: MachineState, key: K, value: MachineState[K]) {
    if (m[key] === value) return;
    m[key] = value;
    this.dirty.add(m.id);
  }
}
