import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINES, type MachineType, POWER_RANGE } from "../../shared/data/machines";
import type { MachineState } from "../../shared/net/protocol";

/** Burn order: cheap fuel first, logs last. */
const FUELS: ItemId[] = ["branches", "logs"];

/**
 * Placed machines and their simulation: each extractor links to the nearest
 * generator in range; a generator with fuel covers the draw of its extractors
 * (slowing them down if overloaded) and burns fuel in proportion to the load;
 * extractors fill their hopper until it is full. Changes are batched and
 * flushed a few times per second.
 */
export class MachineSim {
  readonly all = new Map<number, MachineState>();
  private readonly dirty = new Set<number>();
  private nextId = 1;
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
      link: null,
    };
    this.all.set(m.id, m);
    this.dirty.add(m.id);
    return m;
  }

  remove(id: number) {
    this.all.delete(id);
    this.dirty.delete(id);
  }

  touch(id: number) {
    this.dirty.add(id);
  }

  fuelCount(m: MachineState): number {
    return FUELS.reduce((n, f) => n + (m.fuel[f] ?? 0), 0);
  }

  /** Advance the simulation; returns machines to broadcast (batched). */
  tick(dt: number): MachineState[] {
    const gens = [...this.all.values()].filter((m) => m.type === "generator");
    const demand = new Map<number, number>();
    for (const m of this.all.values()) {
      if (m.type !== "extractor") continue;
      const link = nearest(gens, m)?.id ?? null;
      if (link !== m.link) this.set(m, "link", link);
      const wants = m.stored < MACHINES.extractor.capacity;
      if (link !== null && wants) demand.set(link, (demand.get(link) ?? 0) + MACHINES.extractor.drawKW);
    }
    const share = new Map<number, number>();
    for (const g of gens) share.set(g.id, this.burn(g, demand.get(g.id) ?? 0, dt));
    for (const m of this.all.values()) {
      if (m.type !== "extractor") continue;
      const factor = m.link === null ? -1 : (share.get(m.link) ?? -1);
      const powered = factor >= 0;
      const working = factor > 0 && m.stored < MACHINES.extractor.capacity;
      this.set(m, "powered", powered);
      this.set(m, "working", working);
      if (!working) continue;
      const before = Math.floor(m.stored);
      m.stored = Math.min(MACHINES.extractor.capacity, m.stored + MACHINES.extractor.rate * factor * dt);
      if (Math.floor(m.stored) !== before) this.dirty.add(m.id);
    }
    this.flushIn -= dt;
    if (this.flushIn > 0 || !this.dirty.size) return [];
    this.flushIn = 0.4;
    const out = [...this.dirty].map((id) => this.all.get(id)).filter((m): m is MachineState => !!m);
    this.dirty.clear();
    return out;
  }

  /** Burn fuel for `demandKW`; returns the share of demand met (0..1), or -1 if out of fuel. */
  private burn(g: MachineState, demandKW: number, dt: number): number {
    if (g.burn <= 0 && demandKW > 0) {
      const next = FUELS.find((f) => (g.fuel[f] ?? 0) > 0);
      if (next) {
        g.fuel[next] = (g.fuel[next] ?? 0) - 1;
        g.burn = ITEMS[next].fuelMJ ?? 0;
        this.dirty.add(g.id);
      }
    }
    const fueled = g.burn > 0 || this.fuelCount(g) > 0;
    const supply = fueled ? Math.min(demandKW, MACHINES.generator.outputKW) : 0;
    const before = Math.round(g.burn);
    if (supply > 0) g.burn = Math.max(0, g.burn - (supply / 1000) * dt);
    if (Math.round(g.burn) !== before) this.dirty.add(g.id);
    const load = supply / MACHINES.generator.outputKW;
    if (Math.abs(load - g.load) > 0.04 || (load === 0) !== (g.load === 0)) this.set(g, "load", load);
    this.set(g, "powered", fueled);
    this.set(g, "working", supply > 0);
    if (!fueled) return -1;
    return demandKW > 0 ? supply / demandKW : 0;
  }

  private set<K extends "link" | "powered" | "working" | "load">(m: MachineState, key: K, value: MachineState[K]) {
    if (m[key] === value) return;
    m[key] = value;
    this.dirty.add(m.id);
  }
}

function nearest(gens: MachineState[], m: MachineState): MachineState | undefined {
  let best: MachineState | undefined;
  let bestD = POWER_RANGE;
  for (const g of gens) {
    const d = Math.hypot(g.x - m.x, g.z - m.z);
    if (d <= bestD) {
      bestD = d;
      best = g;
    }
  }
  return best;
}
