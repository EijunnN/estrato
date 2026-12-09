import type { ItemId } from "../data/items";
import { MACHINES } from "../data/machines";
import { assembleRecipe } from "../data/production/assembling";
import { smeltRecipe } from "../data/production/smelting";
import type { Inventory, MachineState } from "../net/protocol";

/**
 * A smelter's or assembler's recipe as one work cycle: what it uses, what it
 * makes and how long it takes at full power. The server runs it; pages and
 * displays read it to say what a machine needs.
 */
export interface Cycle {
  uses: Array<[ItemId, number]>;
  makes: [ItemId, number];
  seconds: number;
}

type Producer = Pick<MachineState, "type" | "recipe" | "input" | "output">;

/** The cycle of the recipe `m` runs, if it runs one. */
export function cycleOf(m: Pick<MachineState, "type" | "recipe">): Cycle | undefined {
  if (m.type === "smelter") {
    const r = smeltRecipe(m.recipe);
    return r && { uses: [[r.input, r.inCount]], makes: [r.output, r.outCount], seconds: r.seconds };
  }
  if (m.type !== "assembler") return undefined;
  const r = assembleRecipe(m.recipe);
  return (
    r && {
      uses: r.inputs.map((i): [ItemId, number] => [i.item, i.count]),
      makes: [r.output, r.outCount],
      seconds: r.seconds,
    }
  );
}

const units = (inv: Inventory) => Object.values(inv).reduce((n, v) => n + (v ?? 0), 0);

/** The first ingredient `m` lacks for one more cycle (undefined: it has them all). */
export const missing = (m: Producer, c: Cycle): ItemId | undefined =>
  c.uses.find(([item, n]) => (m.input[item] ?? 0) < n)?.[0];

/** True if what it makes no longer fits in its output. */
export const outputFull = (m: Producer, c: Cycle) => units(m.output) + c.makes[1] > MACHINES[m.type].capacity;

/** True if `m` has a recipe, every ingredient for one cycle and room for what it makes. */
export function canRun(m: Producer): boolean {
  const c = cycleOf(m);
  return !!c && !missing(m, c) && !outputFull(m, c);
}
