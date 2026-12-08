import type { ItemId } from "../../shared/data/items";
import { MACHINES, type MachineType } from "../../shared/data/machines";
import { smeltRecipe } from "../../shared/data/smelting";
import type { Inventory, MachineState } from "../../shared/net/protocol";

/** A machine as saved: saves from before smelters and storage (v1) lack their fields. */
export type SavedMachine = Pick<MachineState, "id" | "type" | "x" | "z" | "rot" | "hue" | "node"> &
  Partial<MachineState>;

/** A machine just placed: empty and off. Extractors saved before coal (no `ore`) drilled ferrite. */
export function blankMachine(m: SavedMachine): MachineState {
  return {
    ore: m.type === "extractor" ? "ferrite_ore" : null,
    stored: 0,
    fuel: {},
    burn: 0,
    working: false,
    powered: false,
    load: 0,
    recipe: null,
    input: {},
    output: {},
    progress: 0,
    items: {},
    ...m,
  };
}

export const newMachine = (
  id: number,
  type: MachineType,
  x: number,
  z: number,
  rot: number,
  hue: number,
  node: number | null,
  ore?: ItemId,
) => blankMachine({ id, type, x, z, rot, hue, node, ...(ore ? { ore } : {}) });

/** Units in an inventory, all items together. */
export const total = (inv: Inventory) => Object.values(inv).reduce((n, v) => n + (v ?? 0), 0);

/** True if a smelter has a recipe, ore for one cycle and room for what it makes. */
function canSmelt(m: MachineState): boolean {
  const r = smeltRecipe(m.recipe);
  const cap = MACHINES.smelter.capacity;
  return !!r && (m.input[r.input] ?? 0) >= r.inCount && total(m.output) + r.outCount <= cap;
}

/** Does this machine ask its network for power right now? (Full or idle machines draw nothing.) */
export function wantsPower(m: MachineState): boolean {
  if (m.type === "extractor") return m.stored < MACHINES.extractor.capacity;
  if (m.type === "smelter") return canSmelt(m);
  return false;
}

/** Run a powered consumer for `dt` at `factor` of full speed; true if what players see changed. */
export function runConsumer(m: MachineState, factor: number, dt: number): boolean {
  if (m.type === "extractor") {
    const before = Math.floor(m.stored);
    m.stored = Math.min(MACHINES.extractor.capacity, m.stored + MACHINES.extractor.rate * factor * dt);
    return Math.floor(m.stored) !== before;
  }
  const r = m.type === "smelter" ? smeltRecipe(m.recipe) : undefined;
  if (!r) return false;
  const before = Math.floor(m.progress * 10);
  m.progress += (factor * dt) / r.seconds;
  let done = false;
  while (m.progress >= 1 && canSmelt(m)) {
    m.input[r.input] = (m.input[r.input] ?? 0) - r.inCount;
    m.output[r.output] = (m.output[r.output] ?? 0) + r.outCount;
    m.progress -= 1;
    done = true;
  }
  if (!canSmelt(m)) m.progress = 0;
  return done || Math.floor(m.progress * 10) !== before;
}

/** Everything inside a machine, as it goes back to whoever dismantles it. */
export function contents(m: MachineState): Array<[ItemId, number]> {
  const out: Array<[ItemId, number]> = [];
  if (m.stored >= 1 && m.ore) out.push([m.ore, Math.floor(m.stored)]);
  for (const inv of [m.fuel, m.input, m.output, m.items])
    for (const [item, n] of Object.entries(inv) as [ItemId, number][]) if (n > 0) out.push([item, n]);
  return out;
}
