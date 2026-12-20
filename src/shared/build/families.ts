import type { ItemId } from "../data/items";
import { BELT_ITEM, type BeltTier, tierOf } from "../data/ports";
import type { Inventory } from "../net/protocol";
export const walls = ["wall", "window_wall", "door_wall", "belt_wall", "pipe_wall"] as const;
export const roofs = ["roof", "skylight_roof"] as const;
const families: readonly (readonly ItemId[])[] = [
  walls,
  ["foundation", "ramp", "stairs", "walkway", "pillar", "grav_foundation", "energy_rail"],
  roofs,
  ["storage", "storage2", "storage3", "storage4"],
  ["splitter", "merger", "smart_splitter"],
  ["belt", "belt2", "belt3", "belt4", "belt5", "grav_conduit"],
];
export function nextVariant(id: ItemId, inventory: Inventory) {
  const group = families.find((g) => g.includes(id));
  if (group)
    for (let n = 1; n < group.length; n++) {
      const to = group[(group.indexOf(id) + n) % group.length];
      if ((inventory[to] ?? 0) > 0) return to;
    }
  return null;
}
/** The next belt tier the player carries after `tier` (1 → 2 → 3 → 1), or null with no other kind in the inventory. */
export const nextTier = (tier: BeltTier, inventory: Inventory): BeltTier | null =>
  tierOf(nextVariant(BELT_ITEM[tier], inventory)) ?? null;
