import type { ItemId } from "../../shared/data/items";
import type { Inventory } from "../../shared/net/protocol";
import type { ServerPlayer } from "./players";

/** Most of one item a player can carry. */
export const INVENTORY_CAP = 999;

/**
 * Player inventories: the carry cap, and inventories parked by operator key (`ownerKey`, from the player's secret
 * token: see access/OperatorRegistry) while their owner is away, saved with the room. Saves before v20 keyed them
 * by name; those entries are claimed by the first operator who joins under that name.
 */
export class Inventories {
  readonly parked = new Map<string, Inventory>();

  /** Room left for `item` under the cap. */
  space(p: ServerPlayer, item: ItemId): number {
    return Math.max(0, INVENTORY_CAP - (p.inventory[item] ?? 0));
  }

  /** True if every listed amount fits. */
  fits(p: ServerPlayer, items: Array<[ItemId, number]>): boolean {
    const want = new Map<ItemId, number>();
    for (const [item, n] of items) want.set(item, (want.get(item) ?? 0) + n);
    return [...want].every(([item, n]) => n <= this.space(p, item));
  }

  /** Add up to `count` (clamped to the cap); returns how many fit. */
  give(p: ServerPlayer, item: ItemId, count: number): number {
    const n = Math.max(0, Math.min(count, this.space(p, item)));
    p.inventory[item] = (p.inventory[item] ?? 0) + n;
    return n;
  }

  /** A player left: refund their queue and keep what they carried under their key. */
  park(p: ServerPlayer) {
    p.queue.refundAll(p.inventory);
    this.parked.set(p.ownerKey, merge(this.parked.get(p.ownerKey) ?? {}, p.inventory));
  }

  /** A player joined: hand back what was parked under their key. */
  claim(key: string): Inventory {
    const inv = this.parked.get(key) ?? {};
    this.parked.delete(key);
    return inv;
  }

  /** Everything to save: parked inventories plus those of players online (queued jobs counted as refunded). */
  snapshot(online: Iterable<ServerPlayer>): Record<string, Inventory> {
    const out: Record<string, Inventory> = {};
    for (const [key, inv] of this.parked) out[key] = { ...inv };
    for (const p of online)
      out[p.ownerKey] = merge(out[p.ownerKey] ?? {}, merge({ ...p.inventory }, p.queue.pending()));
    return out;
  }
}

function merge(into: Inventory, add: Inventory): Inventory {
  for (const [item, n] of Object.entries(add) as [ItemId, number][])
    if (n > 0) into[item] = Math.min(INVENTORY_CAP, (into[item] ?? 0) + n);
  return into;
}
