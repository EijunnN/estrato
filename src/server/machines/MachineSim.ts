import type { ItemId } from "../../shared/data/items";
import type { MachineType } from "../../shared/data/machines";
import type { CableState, MachineState } from "../../shared/net/protocol";
import { fuelsFor } from "../../shared/refining/machines";
import { networks } from "../../shared/rules/network";
import { blankMachine, newMachine, type SavedMachine } from "./consumers";
import { type PowerOut, runNetwork } from "./power";

export { MIN_WATER } from "./power";

/**
 * Placed machines, the cables between them and their simulation. Everything
 * joined by cables is one network (power.ts): solar panels in the sun, generators and turbines with fuel (and
 * turbines with water) and charged batteries pool their output, its consumers (extractors, smelters: each its own
 * draw) share it, all slowing down evenly when there is not enough, and poles show whether their line carries
 * power. Changes are batched and flushed a few times per second.
 */
export class MachineSim {
  readonly all = new Map<number, MachineState>();
  readonly cables = new Map<number, CableState>();
  private readonly dirty = new Set<number>();
  private groups: number[][] | null = null;
  private nextId = 1;
  private nextCable = 1;
  private flushIn = 0;
  private readonly out: PowerOut = {
    dirty: (id) => this.dirty.add(id),
    set: (m, key, value) => this.set(m, key, value),
  };

  /** `sun`: how much sunlight reaches the panels now, 0..1 (sunFactor of the room's clock). */
  constructor(private readonly sun: () => number = () => 1) {}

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
    return fuelsFor(m.type).reduce((n, f) => n + (m.fuel[f] ?? 0), 0);
  }

  /** Advance the simulation; returns machines to broadcast (batched). */
  tick(dt: number): MachineState[] {
    this.groups ??= networks(this.all.keys(), this.cables.values());
    const sun = this.sun();
    for (const ids of this.groups)
      runNetwork(
        ids.map((id) => this.all.get(id)).filter((m) => !!m),
        dt,
        sun,
        this.out,
      );
    this.flushIn -= dt;
    if (this.flushIn > 0 || !this.dirty.size) return [];
    this.flushIn = 0.4;
    const out = [...this.dirty].map((id) => this.all.get(id)).filter((m): m is MachineState => !!m);
    this.dirty.clear();
    return out;
  }

  private set<K extends "powered" | "working" | "load">(m: MachineState, key: K, value: MachineState[K]) {
    if (m[key] === value) return;
    m[key] = value;
    this.dirty.add(m.id);
  }
}
