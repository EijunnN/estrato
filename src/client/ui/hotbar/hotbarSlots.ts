import { ITEMS, type ItemId, type ItemKind } from "../../../shared/data/items";
import { MACHINE_FOR_ITEM } from "../../../shared/data/machines";
import { tierOf } from "../../../shared/data/ports";
import { STRUCTURE_FOR_ITEM } from "../../../shared/data/structures";
import { isPipeItem } from "../../../shared/hydraulics/lines";
import type { Inventory } from "../../../shared/net/protocol";

/** Slots on the quick bar, one per key 1–8. */
export const HOTBAR_SIZE = 8;
export type Slots = (ItemId | null)[];
/** How an item goes into the world from the bar: the build mode it starts. */
export type PlaceMode = "machine" | "structure" | "belt" | "pipe" | "wire" | "rail" | "rover";

/** The build mode an item starts when picked from the bar, or null if it is not placed (ores, parts, gear). */
export function placeMode(item: ItemId): PlaceMode | null {
  if (MACHINE_FOR_ITEM[item]) return "machine";
  if (STRUCTURE_FOR_ITEM[item]) return "structure";
  if (tierOf(item)) return "belt";
  if (isPipeItem(item)) return "pipe";
  if (item === "rover" || item === "hover") return "rover";
  if (item === "rail") return "rail";
  if (item === "cable") return "wire";
  return null;
}

/** Placeables first, then parts, resources and gear. */
const KIND_RANK: Partial<Record<ItemKind, number>> = { part: 1, resource: 2 };
const rank = (id: ItemId) => (placeMode(id) ? 0 : (KIND_RANK[ITEMS[id].kind] ?? 3));

/**
 * The bar for an inventory: an item keeps its slot while the player holds any, a slot frees up when it runs out, and
 * new items take the first free slots (placeable ones first), so keys never shuffle under the player's fingers.
 */
export function assignSlots(prev: Slots, inv: Inventory): Slots {
  const held = (id: ItemId | null): id is ItemId => !!id && (inv[id] ?? 0) > 0;
  const slots: Slots = Array.from({ length: HOTBAR_SIZE }, (_, i) => {
    const id = prev[i] ?? null;
    return held(id) ? id : null;
  });
  const fresh = (Object.keys(inv) as ItemId[]).filter((id) => held(id) && !slots.includes(id));
  fresh.sort((a, b) => rank(a) - rank(b));
  for (const id of fresh) {
    const free = slots.indexOf(null);
    if (free < 0) break;
    slots[free] = id;
  }
  return slots;
}

/** What pressing a slot's key does: start placing, hold a non-placeable item, or put away what is in hand. */
export type SlotPress = { t: "place"; item: ItemId } | { t: "select"; item: ItemId } | { t: "clear" } | null;

/** Key `index` (0-based) pressed with `active` in hand (its build mode running, or just selected). */
export function pressSlot(slots: Slots, index: number, active: ItemId | null): SlotPress {
  const item = slots[index] ?? null;
  if (!item || item === active) return active ? { t: "clear" } : null;
  return placeMode(item) ? { t: "place", item } : { t: "select", item };
}
