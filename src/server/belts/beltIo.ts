import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { assembleRecipe } from "../../shared/data/production/assembling";
import { smeltingFor } from "../../shared/data/production/smelting";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import { isGenerator } from "../../shared/rules/network";
import { total } from "../machines/consumers";
import type { ResearchSink } from "../tech/TechSystem";

/**
 * How machines meet belts: what each takes in through an input port and what
 * it gives out through an output port, one item at a time.
 */

/** Machines that only pass items on (holding at most their capacity): supports, splitters, mergers. */
export const passesOn = (m: MachineState) => m.type === "support" || m.type === "splitter" || m.type === "merger";

/**
 * Could `m` take `item` through an input (however full it is now)? A research
 * nexus takes only what the room's active research still needs (`research`).
 */
export function takesKind(m: MachineState, item: ItemId, research?: ResearchSink): boolean {
  if (m.type === "nexus") return (research?.needs(item) ?? 0) > 0;
  if (isGenerator(m)) return !!ITEMS[item].fuelMJ; // generators and turbines take fuel
  if (m.type === "smelter") {
    const r = smeltingFor(item);
    return !!r && (m.recipe === null || m.recipe === r.id || total(m.input) === 0);
  }
  if (m.type === "assembler") return !!assembleRecipe(m.recipe)?.inputs.some((i) => i.item === item);
  return m.type === "storage" || passesOn(m);
}

/** Put one `item` into `m` through an input if there is room; true if it went in (a nexus adds it to the research). */
export function accept(m: MachineState, item: ItemId, research?: ResearchSink): boolean {
  if (m.type === "nexus") return !!research && takesKind(m, item, research) && research.deliver(item);
  if (!takesKind(m, item)) return false;
  const into = isGenerator(m) ? m.fuel : m.type === "smelter" || m.type === "assembler" ? m.input : m.items;
  // An assembler counts each ingredient on its own: a full one never takes the other's room.
  const held = m.type === "assembler" ? (into[item] ?? 0) : total(into);
  if (held >= MACHINES[m.type].capacity) return false;
  into[item] = (into[item] ?? 0) + 1;
  if (m.type === "smelter") m.recipe = smeltingFor(item)?.id ?? m.recipe;
  return true;
}

/** Take one item out of `m` through its output, the first `wanted` agrees to; null if there is none. */
export function takeOne(m: MachineState, wanted: (item: ItemId) => boolean): ItemId | null {
  if (m.type === "extractor") {
    if (m.stored < 1 || !m.ore || !wanted(m.ore)) return null;
    m.stored -= 1;
    return m.ore;
  }
  const from =
    m.type === "smelter" || m.type === "assembler" ? m.output : m.type === "storage" || passesOn(m) ? m.items : null;
  return from ? pull(from, wanted) : null;
}

function pull(from: Inventory, wanted: (item: ItemId) => boolean): ItemId | null {
  for (const [item, n] of Object.entries(from) as [ItemId, number][]) {
    if (n < 1 || !wanted(item)) continue;
    from[item] = n - 1;
    if (!from[item]) delete from[item];
    return item;
  }
  return null;
}
