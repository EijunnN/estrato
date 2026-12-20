import type { ItemId } from "../data/items";
import { MACHINES, type MachineType } from "../data/machines";
import { type TechState, techDone } from "../data/tech";
import type { FluidKind } from "../fluids/kinds";
import { EN_PROCESSES } from "../i18n/catalog/en/petro/processes";
import { localize } from "../i18n/localize";
import type { MachineState } from "../net/protocol";
import { PROCESSES, type Process } from "./recipes";
import { isPlant } from "./types";

export type { Process } from "./recipes";
export const PROCESS_BY_ID = new Map(PROCESSES.map((r) => [r.id, r]));
localize("recipes.process", Object.fromEntries(PROCESS_BY_ID), { en: EN_PROCESSES }, ["name"]);
/** The recipes of a plant, in the order its page lists them. */
export const processesOf = (type: MachineType) => PROCESSES.filter((r) => r.machine === type);
export const processUnlocked = (r: Process, tech?: TechState) => !r.tech || !tech || techDone(tech, r.tech);

type Runs = Pick<MachineState, "type" | "recipe">;
/** The recipe a plant runs: the one picked, or its only one (a distillation tower before anyone touches it). */
export function processOf(m: Runs): Process | undefined {
  if (!isPlant(m.type)) return undefined;
  const picked = typeof m.recipe === "string" ? PROCESS_BY_ID.get(m.recipe) : undefined;
  if (picked?.machine === m.type) return picked;
  const all = processesOf(m.type).filter((r) => !r.tech);
  return m.recipe == null && all.length === 1 ? all[0] : undefined;
}

/** Litres of one fluid a plant holds behind a flange: its tank, or two cycles when a recipe moves more than that. */
export const tankOf = (type: MachineType, litres = 0) => Math.max(MACHINES[type].tank, litres * 2);

/**
 * Why a plant cannot start one more cycle: no recipe, an ingredient or a fluid short, or no room for something it
 * makes (the product, or the outlet of one fluid: "Salida de fuelóleo llena"). Null: it can.
 */
export type Stall =
  | { why: "recipe" }
  | { why: "item"; item: ItemId }
  | { why: "fluid"; fluid: FluidKind }
  | { why: "output"; item: ItemId }
  | { why: "outlet"; fluid: FluidKind };

type Holds = Runs & Pick<MachineState, "input" | "output" | "fluids">;
export function stall(m: Holds, r = processOf(m)): Stall | null {
  if (!r) return { why: "recipe" };
  const held = m.fluids ?? {};
  // What blocks the way out comes first: that is what the player has to solve.
  for (const [fluid, n] of r.gives)
    if ((held[fluid] ?? 0) + n > tankOf(m.type, n) + 1e-9) return { why: "outlet", fluid };
  for (const [item, n] of r.makes)
    if ((m.output[item] ?? 0) + n > MACHINES[m.type].capacity) return { why: "output", item };
  for (const [item, n] of r.uses) if ((m.input[item] ?? 0) < n) return { why: "item", item };
  for (const [fluid, n] of r.fluids) if ((held[fluid] ?? 0) < n - 1e-9) return { why: "fluid", fluid };
  return null;
}
export const canProcess = (m: Holds) => !stall(m);

/** What a flange of a plant carries with its recipe: the n-th inlet its n-th fluid in, the n-th outlet its n-th out. */
export function flangeFluid(m: Runs, lane: number): { fluid: FluidKind; flow: "in" | "out"; litres: number } | null {
  const ports = MACHINES[m.type].fluidPorts ?? [];
  const port = ports[lane];
  const r = processOf(m);
  if (!port || !r || port.flow === "any") return null;
  const nth = ports.slice(0, lane).filter((p) => p.flow === port.flow).length;
  const row = (port.flow === "in" ? r.fluids : r.gives)[nth];
  return row ? { fluid: row[0], flow: port.flow, litres: row[1] } : null;
}

/** Litres per minute of `fluid` a plant takes (negative) or gives at full power, for pages and the Codex. */
export const perMinuteOf = (r: Process, litres: number) => (litres * 60) / r.seconds;

/** The recipe that empties a packed item (a desenvasadora picks it from what it is given, like a smelter its ore). */
export const unpacking = (item: ItemId) => PROCESSES.find((r) => r.machine === "unpackager" && r.uses[0]?.[0] === item);

/** Could a plant take `item` through a belt mouth? An unpackager with nothing inside takes any packed fluid. */
export function plantTakes(m: Holds, item: ItemId): boolean {
  if (m.type === "unpackager" && !Object.values(m.input).some((n) => (n ?? 0) > 0)) {
    const next = unpacking(item);
    // What it still holds of another fluid has to leave by its pipe first: two fluids never share its flange.
    return !!next && (next.id === m.recipe || !Object.values(m.fluids ?? {}).some((n) => (n ?? 0) > 0.01));
  }
  return !!processOf(m)?.uses.some(([i]) => i === item);
}
