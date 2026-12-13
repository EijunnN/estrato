import type { ItemId } from "../../shared/data/items";
import { type BeltTier, beltTier, DEFAULT_FILTERS, machinePorts } from "../../shared/data/ports";
import type { BeltState, MachineState } from "../../shared/net/protocol";
import type { RouteStyle } from "../../shared/routing/route";
import { BELT, flowSpeed } from "../../shared/rules/belts";
import type { MachineSim } from "../machines/MachineSim";
import type { ResearchSink } from "../tech/TechSystem";
import { accept, hands, passesOn, roomAtStart, takeOne, takesKind } from "./beltIo";
import { Routers } from "./routers";

/** The two ports a belt joins. */
export type BeltEnds = Pick<BeltState, "from" | "fromPort" | "to" | "toPort">;

/** A belt as sent and saved: positions to the centimeter. */
export const view = (b: BeltState): BeltState => ({
  ...b,
  items: b.items.map((it) => ({ id: it.id, item: it.item, d: Math.round(it.d * 100) / 100 })),
});
/** A plain belt keeps no `tier` (as before there were tiers). */
const tiered = (tier: BeltTier) => (tier === 1 ? {} : { tier });

/**
 * Belts stop when full and resume as soon as the destination accepts an item.
 * Routers handle splitters and mergers. Changed belts are broadcast in batches.
 */
export class BeltSim {
  readonly all = new Map<number, BeltState>();
  private readonly dirty = new Set<number>();
  private nextId = 1;
  /** Ids for items put on belts (unique in the room; never saved, rebuilt from the loaded items). */
  private nextItem = 1;
  private flushIn = 0;
  private readonly routers = new Routers({
    at: (id, port) => this.at(id, port),
    load: (b, item) => {
      this.put(b, item);
      this.dirty.add(b.id);
    },
    delivered: (b) => {
      this.dirty.add(b.id);
      if (b.tier === 3) this.conduitDelivered?.();
    },
  });

  constructor(
    private readonly machines: MachineSim,
    private readonly research?: ResearchSink,
    private readonly conduitDelivered?: () => void,
  ) {}

  /** The belt on port `port` of machine `id` (a port holds one belt at most). */
  at(id: number, port: number): BeltState | undefined {
    for (const b of this.all.values())
      if ((b.from === id && b.fromPort === port) || (b.to === id && b.toPort === port)) return b;
    return undefined;
  }

  add(ends: BeltEnds, length: number, cost: number, tier: BeltTier = 1, style?: RouteStyle): BeltState {
    const b: BeltState = { id: this.nextId++, ...ends, length, cost, items: [], ...tiered(tier) };
    if (style === "straight") b.style = style;
    this.all.set(b.id, b);
    return view(b);
  }

  remove(id: number) {
    this.all.delete(id);
    this.dirty.delete(id);
  }

  /** Change a belt's tier where it lies (its items keep riding); the belt as sent, or undefined if there is none. */
  setTier(id: number, tier: BeltTier): BeltState | undefined {
    const b = this.all.get(id);
    if (!b) return undefined;
    if (tier === 1) delete b.tier;
    else b.tier = tier;
    return view(b);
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
    // Items saved before they had ids (or with clashing ones) get fresh ones; an unknown tier is a plain belt.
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
      const { tier, ...rest } = b;
      this.all.set(b.id, { ...rest, items, ...tiered(beltTier(tier)) });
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
    for (const id of this.routers.tick(this.machines.all.values())) this.machines.touch(id);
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
    const move = flowSpeed(b) * dt;
    // The head goes in during the tick that takes it to the end and the line follows its whole move, so a fast belt
    // loses no room to the tick there either. Mergers take their input heads in turn, splitters hand out (routers.ts).
    const head = b.items[0];
    if (to.type !== "merger" && head && head.d + move >= b.length - 1e-6 && accept(to, head.item, this.research)) {
      b.items.shift();
      if (b.tier === 3) this.conduitDelivered?.();
      this.machines.touch(to.id);
      limit = head.d + move - BELT.ITEM_SPACING;
      moved = true;
    }
    for (const it of b.items) {
      const d = Math.min(it.d + move, limit);
      if (d > it.d + 1e-9) {
        it.d = d;
        moved = true;
      }
      limit = it.d - BELT.ITEM_SPACING;
    }
    if (!hands(from) && roomAtStart(b)) {
      // Machines send what they make and supports pass on what they get, whatever waits at the end
      // (a line into a machine that refuses it jams there). Storage picks what the end of the line takes.
      const picky = from.type === "storage" || from.type === "drone_port";
      const item = takeOne(from, picky ? (i) => this.wants(to, i, b) : () => true);
      if (item) {
        this.put(b, item);
        this.machines.touch(from.id);
        moved = true;
      }
    }
    return moved;
  }

  /**
   * Put `item` on at the start of `b`, exactly one spacing behind the last item (or at the very start): a fast
   * belt whose last item moved past the spacing in this tick loses no room, so a line carries speed / spacing
   * items a second whatever the tick.
   */
  private put(b: BeltState, item: ItemId) {
    const tail = b.items.at(-1);
    b.items.push({ id: this.nextItem++, item, d: tail ? Math.max(0, tail.d - BELT.ITEM_SPACING) : 0 });
  }

  /**
   * Would `item` be taken where a belt into `m` leads? Through supports, lifts and
   * mergers along their output, through a splitter if any output takes it (an
   * output with no belt yet counts as yes), through a smart splitter only along
   * the outputs whose rule lets it through; loops count as no. A nexus at the
   * end of `line` wants only what its research still needs beyond what rides it.
   */
  private wants(m: MachineState, item: ItemId, line?: BeltState, seen = new Set<number>()): boolean {
    if (m.type === "nexus") {
      const riding = line?.items.filter((it) => it.item === item).length ?? 0;
      return (this.research?.needs(item) ?? 0) > riding;
    }
    if (!passesOn(m)) return takesKind(m, item, this.research);
    if (seen.has(m.id)) return false;
    seen.add(m.id);
    const rules = m.type === "smart_splitter" ? (m.filters ?? DEFAULT_FILTERS) : null;
    return machinePorts(m).some((p, port) => {
      if (p.kind !== "out") return false;
      const rule = rules?.[port - 1] ?? "any";
      if (rule !== "any" && rule !== "overflow" && rule !== item) return false;
      const b = this.at(m.id, port);
      const end = b && this.machines.all.get(b.to);
      return !end || this.wants(end, item, undefined, seen);
    });
  }
}
