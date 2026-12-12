import type { ItemId } from "../data/items";
import type { Inventory } from "../net/protocol";
export const walls = ["wall", "window_wall", "door_wall", "belt_wall", "pipe_wall"] as const;
export const roofs = ["roof", "skylight_roof"] as const;
const families: readonly (readonly ItemId[])[] = [
  walls,
  ["foundation", "ramp", "stairs", "walkway", "pillar"],
  roofs,
  ["splitter", "merger", "smart_splitter"],
  ["belt", "belt2"],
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
