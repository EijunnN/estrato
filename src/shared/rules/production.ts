import type { ItemId } from "../data/items";
import { MACHINES, type MachineType } from "../data/machines";
import { assembleRecipe } from "../data/production/assembling";
import { manufactureRecipe } from "../data/production/manufacturing";
import { refineRecipe } from "../data/production/refining";
import { smeltRecipe } from "../data/production/smelting";
import type { Inventory, MachineState } from "../net/protocol";
import type { FluidKind } from "../refining/fluids";

/**
 * A smelter's, assembler's or refinery's recipe as one work cycle: what it uses (a refinery also litres of one fluid
 * from its tank), what it makes and how long it takes at full power. The server runs it; pages and displays read it
 * to say what a machine needs.
 */
export interface Cycle {
  uses: Array<[ItemId, number]>;
  makes: [ItemId, number];
  seconds: number;
  fluid?: [FluidKind, number];
}

type Producer = Pick<MachineState, "type" | "recipe" | "input" | "output" | "water">;

/** Machines that run a recipe: what comes in waits in `input`, what they make in `output`. */
export const MAKERS: ReadonlySet<MachineType> = new Set(["smelter", "assembler", "refinery", "manufacturer"] as const);

/** Assemblers and manufacturers keep each ingredient apart: each fills to its capacity, never taking another's room. */
export const perIngredient = (type: MachineType) => type === "assembler" || type === "manufacturer";

/** The cycle of the recipe `m` runs, if it runs one. */
export function cycleOf(m: Pick<MachineState, "type" | "recipe">): Cycle | undefined {
  if (m.type === "smelter") {
    const r = smeltRecipe(m.recipe);
    return r && { uses: [[r.input, r.inCount]], makes: [r.output, r.outCount], seconds: r.seconds };
  }
  if (m.type === "refinery") {
    const r = refineRecipe(m.recipe);
    return (
      r && {
        ...{ uses: [[r.input, r.inCount]], makes: [r.output, r.outCount], seconds: r.seconds },
        fluid: [r.fluid, r.litres],
      }
    );
  }
  if (m.type !== "assembler" && m.type !== "manufacturer") return undefined;
  const r = m.type === "assembler" ? assembleRecipe(m.recipe) : manufactureRecipe(m.recipe);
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

/** True if a refinery's tank lacks the fluid for one more cycle. */
export const fluidShort = (m: Pick<MachineState, "water">, c: Cycle) => !!c.fluid && m.water < c.fluid[1] - 1e-9;

/** True if what it makes no longer fits in its output. */
export const outputFull = (m: Producer, c: Cycle) => units(m.output) + c.makes[1] > MACHINES[m.type].capacity;

/** True if `m` has a recipe, every ingredient (and fluid) for one cycle and room for what it makes. */
export function canRun(m: Producer): boolean {
  const c = cycleOf(m);
  return !!c && !missing(m, c) && !fluidShort(m, c) && !outputFull(m, c);
}
