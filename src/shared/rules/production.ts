import type { ItemId } from "../data/items";
import { MACHINES, type MachineType } from "../data/machines";
import { assembleRecipe } from "../data/production/assembling";
import { manufactureRecipe } from "../data/production/manufacturing";
import { refineInputs, refineRecipe } from "../data/production/refining";
import { smeltRecipe } from "../data/production/smelting";
import { forgeRecipe, SYNTHESIS } from "../gravity/forge";
import { isMill, milling, millTypes } from "../mills/cycles";
import type { Inventory, MachineState } from "../net/protocol";
import { isLab, LABS } from "../physics/catalog";
import { cycles } from "../physics/cycles";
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
  /** A by-product: it waits in the same output, with its own room (BYPRODUCT_ROOM). */
  extra?: [ItemId, number];
}

/** How many units of a by-product a machine holds before it stops ("Salida secundaria llena"). */
export const BYPRODUCT_ROOM = 30;

type Producer = Pick<MachineState, "type" | "recipe" | "input" | "output" | "water">;

/** Machines that run a recipe: what comes in waits in `input`, what they make in `output`. */
export const MAKERS: ReadonlySet<MachineType> = new Set<MachineType>([
  ...millTypes,
  ...(Object.keys(LABS) as MachineType[]),
  "smelter",
  "assembler",
  "refinery",
  "manufacturer",
  "graviton_synth",
  "field_forge",
] as const);

/** Assemblers and manufacturers keep each ingredient apart: each fills to its capacity, never taking another's room. */
export const perIngredient = (type: MachineType) => MAKERS.has(type) && type !== "smelter" && type !== "refinery";

/** The cycle of the recipe `m` runs, if it runs one. */
export function cycleOf(m: Pick<MachineState, "type" | "recipe">): Cycle | undefined {
  if (isMill(m.type)) return milling[m.type];
  if (isLab(m.type)) return cycles[m.type];
  if (m.type === "graviton_synth") return SYNTHESIS;
  if (m.type === "field_forge") return forgeRecipe(m.recipe);
  if (m.type === "smelter") {
    const r = smeltRecipe(m.recipe);
    return r && { uses: [[r.input, r.inCount]], makes: [r.output, r.outCount], seconds: r.seconds };
  }
  if (m.type === "refinery") {
    const r = refineRecipe(m.recipe);
    return (
      r && {
        ...{ uses: refineInputs(r), makes: [r.output, r.outCount], seconds: r.seconds },
        ...{ fluid: [r.fluid, r.litres], ...(r.extra ? { extra: r.extra } : {}) },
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

/** True if what it makes no longer fits in its output (a by-product has its own room and does not count). */
export const outputFull = (m: Producer, c: Cycle) =>
  units(m.output) - (c.extra ? (m.output[c.extra[0]] ?? 0) : 0) + c.makes[1] > MACHINES[m.type].capacity;

/** True if its by-product no longer fits: the machine stops until some of it is taken away. */
export const extraFull = (m: Pick<Producer, "output">, c: Cycle) =>
  !!c.extra && (m.output[c.extra[0]] ?? 0) + c.extra[1] > BYPRODUCT_ROOM;

/** True if `m` has a recipe, every ingredient (and fluid) for one cycle and room for what it makes. */
export function canRun(m: Producer): boolean {
  const c = cycleOf(m);
  return !!c && !missing(m, c) && !fluidShort(m, c) && !outputFull(m, c) && !extraFull(m, c);
}
