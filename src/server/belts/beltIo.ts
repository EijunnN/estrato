import type { ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { assembleRecipe } from "../../shared/data/production/assembling";
import { refineRecipe } from "../../shared/data/production/refining";
import { smeltingFor } from "../../shared/data/production/smelting";
import type { BeltState, Inventory, MachineState } from "../../shared/net/protocol";
import { fuelsFor } from "../../shared/refining/machines";
import { BELT } from "../../shared/rules/belts";
import { isGenerator } from "../../shared/rules/network";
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
  if (m.type === "assembler") return !!assembleRecipe(m.recipe)?.inputs.some((i) => i.item === item);
  if (m.type === "refinery") return refineRecipe(m.recipe)?.input === item;
  if (m.type === "drone_port") return m.droneMode !== "receive"; // a sending port loads its drone's cargo
  if (m.type === "train_station") return m.trainMode !== "unload"; // a loading station fills its trains
  return m.type === "storage" || passesOn(m);
}

/** Put one `item` into `m` through an input if there is room; true if it went in (a nexus adds it to the research). */
export function accept(m: MachineState, item: ItemId, research?: ResearchSink): boolean {
  if (m.type === "nexus") return !!research && takesKind(m, item, research) && research.deliver(item);
  if (!takesKind(m, item)) return false;
  const into = isGenerator(m) ? m.fuel : makes(m) ? m.input : m.items;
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
  const from = makes(m)
    ? m.output
    : m.type === "storage" || passesOn(m) || (m.type === "drone_port" && m.droneMode === "receive") || unloads(m)
      ? m.items
      : null;
  return from ? pull(from, wanted) : null;
}

/** Machines that run a recipe: what comes in waits in `input`, what they make in `output`. */
const makes = (m: MachineState) => m.type === "smelter" || m.type === "assembler" || m.type === "refinery";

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
