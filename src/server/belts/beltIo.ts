import type { ItemId } from "../../shared/data/items";
import { holdOf } from "../../shared/data/ports";
import { smeltingFor } from "../../shared/data/production/smelting";
import { drillsOre } from "../../shared/mills/cycles";
import type { BeltState, Inventory, MachineState } from "../../shared/net/protocol";
import { plantTakes, unpacking } from "../../shared/petro/process";
import { isPlant } from "../../shared/petro/types";
import { fuelsFor } from "../../shared/refining/machines";
import { BELT } from "../../shared/rules/belts";
import { isGenerator } from "../../shared/rules/network";
import { cycleOf, MAKERS, perIngredient } from "../../shared/rules/production";
import { isStore } from "../../shared/storage/types";
import { total } from "../machines/consumers";
import type { ResearchSink } from "../tech/TechSystem";

/**
 * How machines meet belts: what each takes in through an input port and what
 * it gives out through an output port, one item at a time.
 */

/** Machines that only pass items on (holding at most their capacity): supports, splitters, mergers, lifts. */
const PASS: ReadonlySet<string> = new Set(["support", "splitter", "merger", "smart_splitter", "lift"]);
export const passesOn = (m: MachineState) => PASS.has(m.type);

/** Room at the start of a belt for one more item (a hair of float error allowed, so a fast belt never waits a tick). */
export const roomAtStart = (b: BeltState) => {
  const tail = b.items.at(-1);
  return !tail || tail.d >= BELT.ITEM_SPACING - 1e-6;
};

/** Full and stopped: no room at its start, every item packed against the next, and the head waiting at the end. */
export function backedUp(b: BeltState): boolean {
  if (roomAtStart(b)) return false;
  const head = b.items[0];
  if (!head || head.d < b.length - 1e-6) return false;
  return b.items.every((it, i) => i === 0 || (b.items[i - 1]?.d ?? 0) - it.d <= BELT.ITEM_SPACING + 1e-6);
}

/** Machines whose outputs the routers fill (in turn, or by rule), not the belt's own pull. */
export const hands = (m: MachineState) => m.type === "splitter" || m.type === "smart_splitter";

/**
 * Could `m` take `item` through an input (however full it is now)? A research
 * nexus takes only what the room's active research still needs (`research`).
 */
export function takesKind(m: MachineState, item: ItemId, research?: ResearchSink): boolean {
  if (m.type === "nexus") return (research?.needs(item) ?? 0) > 0;
  if (isGenerator(m)) return fuelsFor(m.type).includes(item); // generators and turbines take fuel, reactors rods
  if (m.type === "smelter") {
    const r = smeltingFor(item);
    return !!r && (m.recipe === null || m.recipe === r.id || total(m.input) === 0);
  }
  if (MAKERS.has(m.type)) return !!cycleOf(m)?.uses.some(([i]) => i === item);
  if (isPlant(m.type)) return plantTakes(m, item);
  // A sending port loads its drone's cargo; a sending coupler what it throws to its partner.
  if (m.type === "drone_port" || m.type === "grav_coupler") return m.droneMode !== "receive";
  if (m.type === "train_station") return m.trainMode !== "unload"; // a loading station fills its trains
  return isStore(m.type) || passesOn(m);
}

/** Put one `item` into `m` through an input if there is room; true if it went in (a nexus adds it to the research). */
export function accept(m: MachineState, item: ItemId, research?: ResearchSink): boolean {
  if (m.type === "nexus") return !!research && takesKind(m, item, research) && research.deliver(item);
  if (!takesKind(m, item)) return false;
  const into = isGenerator(m) ? m.fuel : makes(m) ? m.input : m.items;
  // Assemblers, manufacturers and two-ingredient refineries count each ingredient on its own: a full one never
  // takes another's room.
  const apart =
    perIngredient(m.type) || isPlant(m.type) || (m.type === "refinery" && (cycleOf(m)?.uses.length ?? 0) > 1);
  const held = apart ? (into[item] ?? 0) : total(into);
  if (held >= (m.type === "train_station" && m.freight?.hub ? 3600 : holdOf(m))) return false;
  into[item] = (into[item] ?? 0) + 1;
  if (m.type === "smelter") m.recipe = smeltingFor(item)?.id ?? m.recipe;
  if (m.type === "unpackager") m.recipe = unpacking(item)?.id ?? m.recipe;
  return true;
}

/** Take one item out of `m` through its output, the first `wanted` agrees to; null if there is none. */
export function takeOne(m: MachineState, wanted: (item: ItemId) => boolean): ItemId | null {
  if (drillsOre(m.type)) {
    if (m.stored < 1 || !m.ore || !wanted(m.ore)) return null;
    m.stored -= 1;
    return m.ore;
  }
  const from =
    makes(m) || m.type === "reactor" // a reactor gives out its waste
      ? m.output
      : isStore(m.type) ||
          passesOn(m) ||
          ((m.type === "drone_port" || m.type === "grav_coupler") && m.droneMode === "receive") ||
          unloads(m)
        ? m.items
        : null;
  return from ? pull(from, wanted) : null;
}

const makes = (m: MachineState) => MAKERS.has(m.type) || isPlant(m.type);

const unloads = (m: MachineState) => m.type === "train_station" && m.trainMode === "unload";

function pull(from: Inventory, wanted: (item: ItemId) => boolean): ItemId | null {
  for (const [item, n] of Object.entries(from) as [ItemId, number][]) {
    if (n < 1 || !wanted(item)) continue;
    from[item] = n - 1;
    if (!from[item]) delete from[item];
    return item;
  }
  return null;
}
