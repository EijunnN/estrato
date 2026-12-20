import type { ItemId } from "../../shared/data/items";
import { MACHINES, type MachineType } from "../../shared/data/machines";
import { DEFAULT_FILTERS, type FilterRule } from "../../shared/data/ports";
import type { BeltState, MachineState } from "../../shared/net/protocol";
import { beltSpeed } from "../../shared/rules/belts";
import { total } from "../machines/consumers";
import { backedUp, roomAtStart } from "./beltIo";

/** What the splitters and mergers need from the belt simulation. */
export interface RouterBelts {
  /** The belt on port `port` of machine `id`, if one is laid there. */
  at(id: number, port: number): BeltState | undefined;
  /** Put `item` at the start of `b` (room already checked). */
  load(b: BeltState, item: ItemId): void;
  /** `b`'s head item left it (into machine `into`). */
  delivered(b: BeltState, into: number): void;
}

/** Port indices of a kind, in the order the machine lists them. */
const portsOf = (type: MachineType, kind: "in" | "out") =>
  MACHINES[type].ports.flatMap((p, i) => (p.kind === kind ? [i] : []));

/**
 * Splitters and mergers, served in turn (round-robin) so the first belt laid
 * never takes everything. Each keeps a pointer to the port to try first (in
 * memory only: after a restart they start again from their first port).
 *
 * - Splitter: its held item goes on the next output, in port order, whose belt
 *   has room at the start; outputs with no belt or a jammed one are skipped,
 *   so the line keeps flowing while any output is free.
 * - Merger: while it is empty, it takes the head of the next input belt, in
 *   port order, that has an item waiting at its end.
 * - Smart splitter: like a splitter, but each output (ports 1, 2, 3) has a
 *   rule. Its held item goes first to an output set to that very item, else to
 *   one set to "any", and only when neither can take it to an "overflow" one
 *   (an output "none" never gets anything); outputs of the same rank share in
 *   turn. It moves down a rank only when every belt of the rank above is backed
 *   up (or missing), not while one is just busy taking the item before.
 */
export class Routers {
  private readonly turn = new Map<string, number>();

  constructor(private readonly belts: RouterBelts) {}

  /** One pass over every splitter and merger; the machines whose contents changed. */
  tick(machines: Iterable<MachineState>): number[] {
    const changed: number[] = [];
    for (const m of machines) {
      const moved =
        m.type === "splitter" || m.type === "smart_splitter"
          ? this.split(m)
          : m.type === "merger"
            ? this.merge(m)
            : false;
      if (moved) changed.push(m.id);
    }
    return changed;
  }

  private split(m: MachineState): boolean {
    const held = (Object.entries(m.items) as [ItemId, number][]).find(([, n]) => n >= 1)?.[0];
    if (!held) return false;
    const send = (port: number) => {
      const b = this.belts.at(m.id, port);
      if (!b || !roomAtStart(b)) return false;
      const left = (m.items[held] ?? 0) - 1;
      if (left > 0) m.items[held] = left;
      else delete m.items[held];
      this.belts.load(b, held);
      return true;
    };
    const outs = portsOf(m.type, "out");
    if (m.type === "splitter") return this.inTurn(`${m.id}`, outs, send);
    const rules = m.filters ?? DEFAULT_FILTERS;
    const ranked: FilterRule[] = [held, "any", "overflow"];
    for (const [rank, rule] of ranked.entries()) {
      const ports = outs.filter((_, i) => rules[i] === rule);
      // Balance equal filter ranks by line capacity when high-speed belts are connected.
      const fast = ports.some((port) => (this.belts.at(m.id, port)?.tier ?? 1) >= 4);
      const schedule = fast
        ? ports.flatMap((port) =>
            Array<number>(Math.round(beltSpeed(this.belts.at(m.id, port)?.tier) / 0.75)).fill(port),
          )
        : ports;
      if (this.inTurn(`${m.id}:${rank}`, schedule, send)) return true;
      // A belt of this rank only busy for a moment (not backed up): wait for it, never spill to a lower rank.
      if (ports.some((port) => this.belts.at(m.id, port) && !backedUp(this.belts.at(m.id, port)!))) return false;
    }
    return false;
  }

  private merge(m: MachineState): boolean {
    if (total(m.items) >= MACHINES[m.type].capacity) return false;
    return this.inTurn(`${m.id}`, portsOf(m.type, "in"), (port) => {
      const b = this.belts.at(m.id, port);
      const head = b?.items[0];
      if (!b || !head || head.d < b.length - 1e-6) return false;
      b.items.shift();
      m.items[head.item] = (m.items[head.item] ?? 0) + 1;
      this.belts.delivered(b, m.id);
      return true;
    });
  }

  /** Try `ports` in a circle from this machine's pointer; on the first that works, point past it. */
  private inTurn(key: string, ports: number[], attempt: (port: number) => boolean): boolean {
    const start = this.turn.get(key) ?? 0;
    for (let i = 0; i < ports.length; i++) {
      const k = (start + i) % ports.length;
      if (attempt(ports[k] ?? -1)) {
        this.turn.set(key, (k + 1) % ports.length);
        return true;
      }
    }
    return false;
  }
}
