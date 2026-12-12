import type { Inventory } from "../../shared/net/protocol";
import { entries, units } from "../../shared/vehicles/rover";
import { INVENTORY_CAP } from "../state/Inventories";
export function bulk(inv: Inventory, box: Inventory, cap: number, op: "same" | "collect") {
  const out = op === "collect";
  let space = cap - units(box);
  const plan = entries(box).flatMap(([item, n]) => {
    if (n <= 0) return [];
    const have = inv[item] ?? 0;
    const count = out ? Math.min(n, INVENTORY_CAP - have) : Math.min(have, space);
    if (count <= 0) return [];
    if (!out) space -= count;
    return [{ item, delta: out ? count : -count }];
  });
  for (const { item, delta } of plan) {
    inv[item] = (inv[item] ?? 0) + delta;
    box[item] = (box[item] ?? 0) - delta;
  }
  return plan.length > 0;
}
