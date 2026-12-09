import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINES, type MachineType } from "../../shared/data/machines";
import type { CableState, MachineState } from "../../shared/net/protocol";
import { isConsumer, isGenerator, networks } from "../../shared/rules/network";
import { blankMachine, newMachine, runConsumer, type SavedMachine, wantsPower } from "./consumers";

/** What generators and turbines burn, first to last (the cheapest goes first). */
const FUELS: ItemId[] = ["branches", "logs", "coal"];
/** A turbine runs only with at least this much water in its boiler (L). */
export const MIN_WATER = 0.05;

/**
 * Placed machines, the cables between them and their simulation. Everything
 * joined by cables is one network: its generators and turbines with fuel (and
 * turbines with water) pool their output, each its own,
 * its consumers (extractors, smelters: each its own draw) share it, all slowing
 * down evenly when there is not enough, each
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

  add(
    type: MachineType,
    x: number,
    z: number,
    rot: number,
    hue: number,
    node: number | null,
    ore?: ItemId,
  ): MachineState {
    const m = newMachine(this.nextId++, type, x, z, rot, hue, node, ore);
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

  /** Restore a save (older saves get the fields they lack). */
  load(s: { machines: SavedMachine[]; cables: CableState[]; next: { machine: number; cable: number } }) {
    for (const m of s.machines) this.all.set(m.id, blankMachine(m));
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
    const gens = members.filter(isGenerator);
    const consumers = members.filter(isConsumer);
    const wanting = consumers.filter(wantsPower);
    const demand = wanting.reduce((kw, m) => kw + MACHINES[m.type].drawKW, 0);
    // Light the next fuel item where needed, then pool what the fueled generators can give.
    const fueled = gens.filter((g) => this.refuel(g, demand > 0));
    const capacity = fueled.reduce((kw, g) => kw + MACHINES[g.type].outputKW, 0);
    const supply = Math.min(demand, capacity);
    for (const g of gens) {
      const def = MACHINES[g.type];
      const part = fueled.includes(g) && capacity > 0 ? supply * (def.outputKW / capacity) : 0;
      const before = Math.round(g.burn);
      if (part > 0) g.burn = Math.max(0, g.burn - (part / 1000) * dt);
      if (Math.round(g.burn) !== before) this.dirty.add(g.id);
      const load = part / def.outputKW;
      // A turbine boils water as it burns: `rate` L/s at full load.
      if (def.tank > 0 && load > 0) {
        const was = Math.floor(g.water);
        g.water = Math.max(0, g.water - def.rate * load * dt);
        if (Math.floor(g.water) !== was) this.dirty.add(g.id);
      }
      if (Math.abs(load - g.load) > 0.04 || (load === 0) !== (g.load === 0)) this.set(g, "load", load);
      this.set(g, "powered", fueled.includes(g));
      this.set(g, "working", part > 0);
    }
    const factor = capacity > 0 ? (demand > 0 ? supply / demand : 0) : -1;
    for (const m of consumers) {
      const working = factor > 0 && wanting.includes(m);
      this.set(m, "powered", factor >= 0);
      this.set(m, "working", working);
      if (working && runConsumer(m, factor, dt)) this.dirty.add(m.id);
    }
    for (const m of members) {
      if (m.type !== "pole") continue;
      this.set(m, "powered", capacity > 0);
      this.set(m, "working", supply > 0);
    }
  }

  /** Make sure a generator has something burning if there is demand; true if it can run (fuel, and water for a turbine). */
  private refuel(g: MachineState, demand: boolean): boolean {
    if (MACHINES[g.type].tank > 0 && g.water < MIN_WATER) return false;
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
