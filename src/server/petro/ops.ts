import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { TECH_BY_ID, type TechState } from "../../shared/data/tech";
import { FLUIDS, type FluidKind, isFluid } from "../../shared/fluids/kinds";
import { isValveStep } from "../../shared/fluids/state";
import { lanesOf } from "../../shared/fluids/taps";
import { t } from "../../shared/i18n/t";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import { flangeFluid, PROCESS_BY_ID, processOf, processUnlocked } from "../../shared/petro/process";
import { isBigTank, isBurner, isPlant } from "../../shared/petro/types";

/** What a petro machine's page may ask, and what it needs of the room and the player to do it. */
export interface PetroArgs {
  item: ItemId | null;
  count: unknown;
  recipe: unknown;
  port: unknown;
}
export interface PetroCtx {
  tech?: TechState;
  /** The fluid the circuit on flange `lane` carries, leaving this machine out (null: none, or no pipe). */
  around(lane: number): FluidKind | null;
  /** Give these back to the player: true if they all fitted (else nothing moves). */
  giveBack(items: Array<[ItemId, number]>): boolean;
  /** Up to `max` of `item` from the player into `into`; how many moved. */
  move(into: Inventory, item: ItemId, max: number): number;
  /** Up to `count` items of `from` into the player's inventory. */
  take(from: Inventory, count: unknown): boolean;
  fail(reason: string): false;
}

/** Pick a plant's recipe: researched, and every flange it changes must match what its pipe already carries. */
function recipe(m: MachineState, id: unknown, ctx: PetroCtx): boolean {
  const r = typeof id === "string" ? PROCESS_BY_ID.get(id) : undefined;
  if (!r || r.machine !== m.type || processOf(m)?.id === r.id) return false;
  if (!processUnlocked(r, ctx.tech) && r.tech)
    return ctx.fail(t("petro.recipeLocked", { tech: TECH_BY_ID[r.tech].name, name: r.name }));
  for (const lane of lanesOf(m.type)) {
    const need = flangeFluid({ type: m.type, recipe: r.id }, lane)?.fluid;
    const have = ctx.around(lane);
    if (need && have && have !== need)
      return ctx.fail(t("petro.recipeClash", { have: FLUIDS[have].name, name: r.name, need: FLUIDS[need].name }));
  }
  const back = (Object.entries(m.input) as [ItemId, number][]).filter(([, n]) => n > 0);
  if (!ctx.giveBack(back)) return ctx.fail(t("petro.emptyFirst"));
  m.input = {};
  m.recipe = r.id;
  m.progress = 0;
  return true;
}

/** An ingredient of its recipe into a plant by hand, up to its capacity of that ingredient. */
function load(m: MachineState, item: ItemId, count: unknown, ctx: PetroCtx): boolean {
  const r = processOf(m);
  if (!r) return ctx.fail(t("petro.noRecipe"));
  if (!r.uses.some(([i]) => i === item)) return ctx.fail(t("works.notInRecipe", { name: ITEMS[item].name }));
  const room = MACHINES[m.type].capacity - (m.input[item] ?? 0);
  const max = typeof count === "number" && Number.isInteger(count) && count > 0 ? Math.min(count, room) : room;
  return ctx.move(m.input, item, max) > 0;
}

/** Vent what a machine holds (the fluid is lost: the player asked for it). */
function drain(m: MachineState): boolean {
  const had = m.water > 0 || !!m.fluid || Object.values(m.fluids ?? {}).some((n) => (n ?? 0) > 0);
  if (!had) return false;
  m.water = 0;
  m.flow = 0;
  if (isBigTank(m.type) || m.type === "fluid_dock") m.fluid = null;
  if (m.fluids) m.fluids = {};
  return true;
}

/**
 * What players do with the machines of G11 from their page (all of it unchecked, from the network). Undefined: not
 * an operation of theirs (the usual ones go on: standby, dismantle); true if the machine changed.
 */
export function petroUse(m: MachineState, op: string, a: PetroArgs, ctx: PetroCtx): boolean | undefined {
  if (op === "recipe" && isPlant(m.type)) return recipe(m, a.recipe, ctx);
  if (op === "load" && isPlant(m.type)) return !!a.item && load(m, a.item, a.count, ctx);
  if (op === "take" && isPlant(m.type)) return ctx.take(m.output, a.count);
  if (op === "drain" && (isPlant(m.type) || isBurner(m.type) || isBigTank(m.type) || m.type === "fluid_dock"))
    return drain(m);
  if (op === "limit" && m.type === "flow_valve") {
    const next = isValveStep(a.count) ? a.count : undefined;
    if (m.limit === next) return false;
    if (next) m.limit = next;
    else delete m.limit;
    return true;
  }
  if (op === "lock" && isBigTank(m.type)) {
    const next = isFluid(a.recipe) ? a.recipe : null;
    if (next && m.fluid && m.fluid !== next && m.water > 0) return ctx.fail(t("petro.emptyFirst"));
    if ((m.lock ?? null) === next) return false;
    if (next) m.lock = next;
    else delete m.lock;
    return true;
  }
  if (op === "alarm" && isBigTank(m.type)) {
    const pct = (v: unknown) => (typeof v === "number" && v >= 0 && v <= 100 ? Math.round(v) / 100 : null);
    const [low, high] = [pct(a.port), pct(a.count)];
    if (low === null || high === null || low > high) return false;
    if (low === 0 && high === 1) delete m.alarm;
    else m.alarm = [low, high];
    return true;
  }
  return undefined;
}
