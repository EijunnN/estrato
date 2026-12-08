import type { ItemId } from "../../shared/data/items";
import type { BeltState, MachineState } from "../../shared/net/protocol";
import { BELT } from "../../shared/rules/belts";
import type { MachineSim } from "../machines/MachineSim";
import { accept, takeOne, takesKind } from "./beltIo";

/** The two ports a belt joins. */
export type BeltEnds = Pick<BeltState, "from" | "fromPort" | "to" | "toPort">;

/** A belt as sent and saved: positions to the centimeter. */
const view = (b: BeltState): BeltState => ({
  ...b,
  items: b.items.map((it) => ({ id: it.id, item: it.item, d: Math.round(it.d * 100) / 100 })),
});

/**
 * Conveyor belts and the items riding them. Every tick items move toward the
 * belt's end at BELT.SPEED, never closer than BELT.ITEM_SPACING to the one
 * ahead (so a belt whose end cannot deliver fills up and stops, and starts
 * again when there is room). The head item goes into the input machine when
 * it reaches the end and fits; when the start is clear the output machine puts
 * the next item on, one the far end can take (supports pass items straight
 * on). Changed belts are batched and flushed a few times per second.
 */
export class BeltSim {
  readonly all = new Map<number, BeltState>();
  private readonly dirty = new Set<number>();
  private nextId = 1;
  /** Ids for items put on belts (unique in the room; never saved, rebuilt from the loaded items). */
  private nextItem = 1;
  private flushIn = 0;

  constructor(private readonly machines: MachineSim) {}

  add(ends: BeltEnds, length: number, cost: number): BeltState {
    const b: BeltState = { id: this.nextId++, ...ends, length, cost, items: [] };
    this.all.set(b.id, b);
    return view(b);
  }

  remove(id: number) {
    this.all.delete(id);
    this.dirty.delete(id);
  }

  /** Belts with an end on machine `id`. */
  of(id: number): BeltState[] {
    return [...this.all.values()].filter((b) => b.from === id || b.to === id);
  }

  list(): BeltState[] {
    return [...this.all.values()].map(view);
  }

  save(): { belts: BeltState[]; next: number } {
    return { belts: this.list(), next: this.nextId };
  }

  load(belts: BeltState[], next: number) {
    // Items saved before they had ids (or with clashing ones) get fresh ones.
    const ok = (id: unknown): id is number => Number.isInteger(id);
    const ids = belts.flatMap((b) => b.items.map((it) => it.id)).filter(ok);
    this.nextItem = Math.max(0, ...ids) + 1;
    const seen = new Set<number>();
    for (const b of belts) {
      const items = b.items.map((it) => {
        const id = ok(it.id) && !seen.has(it.id) ? it.id : this.nextItem++;
        seen.add(id);
        return { ...it, id };
      });
      this.all.set(b.id, { ...b, items });
    }
    this.nextId = Math.max(next, Math.max(0, ...this.all.keys()) + 1);
  }

  /** Move everything along; returns belts to broadcast (batched). */
  tick(dt: number): BeltState[] {
    for (const b of this.all.values()) {
      const from = this.machines.all.get(b.from);
      const to = this.machines.all.get(b.to);
      if (from && to && this.step(b, from, to, dt)) this.dirty.add(b.id);
    }
    this.flushIn -= dt;
    if (this.flushIn > 0 || !this.dirty.size) return [];
    this.flushIn = 0.3;
    const out = [...this.dirty].map((id) => this.all.get(id)).filter((b): b is BeltState => !!b);
    this.dirty.clear();
    return out.map(view);
  }

  private step(b: BeltState, from: MachineState, to: MachineState, dt: number): boolean {
    let moved = false;
    let limit = b.length;
    for (const it of b.items) {
      const d = Math.min(it.d + BELT.SPEED * dt, limit);
      if (d > it.d + 1e-9) {
        it.d = d;
        moved = true;
      }
      limit = it.d - BELT.ITEM_SPACING;
    }
    const head = b.items[0];
    if (head && head.d >= b.length - 1e-6 && accept(to, head.item)) {
      b.items.shift();
      this.machines.touch(to.id);
      moved = true;
    }
    const tail = b.items.at(-1);
    if (!tail || tail.d >= BELT.ITEM_SPACING) {
      // Machines send what they make and supports pass on what they get, whatever waits at the end
      // (a line into a machine that refuses it jams there). Storage picks what the end of the line takes.
      const item = takeOne(from, from.type === "storage" ? (i) => this.wants(to, i, 0) : () => true);
      if (item) {
        b.items.push({ id: this.nextItem++, item, d: 0 });
        this.machines.touch(from.id);
        moved = true;
      }
    }
    return moved;
  }

  /** Would `item` be taken where this belt leads (through supports, to the machine at the end of the line)? */
  private wants(m: MachineState, item: ItemId, depth: number): boolean {
    if (m.type !== "support") return takesKind(m, item);
    const next = [...this.all.values()].find((b) => b.from === m.id);
    const end = next && this.machines.all.get(next.to);
    return !end || depth > 16 || this.wants(end, item, depth + 1);
  }
}
