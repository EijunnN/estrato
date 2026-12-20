import { contractHint } from "../../shared/campaign/expansions";
import type { ItemId } from "../../shared/data/items";
import { assembleRecipe } from "../../shared/data/production/assembling";
import { refineRecipe } from "../../shared/data/production/refining";
import { TECH_BY_ID, type TechState, techDone } from "../../shared/data/tech";
import { forgeRecipe } from "../../shared/gravity/forge";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { FLUIDS, type FluidKind } from "../../shared/refining/fluids";
import { cycleOf, MAKERS } from "../../shared/rules/production";

/** What a recipe change needs of the room and the player. */
export interface RecipeCtx {
  /** The room's research (none: everything allowed, as in tests). */
  tech?: TechState;
  /** May the colony use this recipe? (Alternative recipes come from capsules; none: everything allowed.) */
  alts?(recipe: string): boolean;
  /** The fluid the rest of its pipe network carries on flange `lane` (null: none, or no pipe). */
  around(lane?: number): FluidKind | null;
  /** Give these back to the player: true if they all fitted (else nothing moves). */
  giveBack(items: Array<[ItemId, number]>): boolean;
  fail(reason: string): false;
}

/** The ingredients an assembler's, manufacturer's or refinery's recipe takes (undefined: none picked, or another machine). */
export function recipeInputs(m: MachineState): ItemId[] | undefined {
  if (!MAKERS.has(m.type) || m.type === "smelter") return undefined;
  return cycleOf(m)?.uses.map(([item]) => item);
}

/** The machine whose recipe changes, for the "empty it first" refusal. */
type Maker = "forge" | "assembler" | "refinery" | "manufacturer";
const FULL: Record<Maker, () => string> = {
  forge: () => t("plant.refineFullForge"),
  assembler: () => t("plant.refineFullAssembler"),
  refinery: () => t("plant.refineFullRefinery"),
  manufacturer: () => t("plant.refineFullManufacturer"),
};

/** Swap the recipe: the old ingredients go back to the player (all of them, or the change is refused). */
export function swap(m: MachineState, recipe: string, ctx: RecipeCtx, what: Maker): boolean {
  const back = (Object.entries(m.input) as [ItemId, number][]).filter(([, n]) => n > 0);
  if (!ctx.giveBack(back)) return ctx.fail(FULL[what]());
  m.input = {};
  m.recipe = recipe;
  m.progress = 0;
  return true;
}

/** Why an alternative recipe may not be picked yet (false: it may). */
export const altLocked = (r: { id: string; alt?: boolean; name?: string }, ctx: RecipeCtx) =>
  !!r.alt &&
  !!ctx.alts &&
  !ctx.alts(r.id) &&
  ctx.fail(t("plant.refineAltLocked", { name: r.name ?? t("plant.refineRecipeFallback") })) === false;

/** Pick an assembler's recipe; what it made stays to collect. */
export function assemblerRecipe(m: MachineState, id: unknown, ctx: RecipeCtx): boolean {
  if (m.type === "field_forge") {
    const f = forgeRecipe(id);
    return !!f && m.recipe !== f.id && swap(m, f.id, ctx, "forge");
  }
  const r = assembleRecipe(id);
  if (m.type !== "assembler" || !r || m.recipe === r.id || altLocked(r, ctx)) return false;
  if (r.tech && ctx.tech && !techDone(ctx.tech, r.tech)) return ctx.fail(contractHint(r.tech));
  return swap(m, r.id, ctx, "assembler");
}

/**
 * Pick a refinery's recipe. The research must allow it (fuel rods: Energía Nuclear) and its fluid must be the one its
 * pipe network carries; the old ingredient goes back to the player (all of it, or the change is refused), what it
 * made stays to collect, and if the fluid changes its small tank is emptied (water and gas never mix).
 */
export function refineryRecipe(m: MachineState, id: unknown, ctx: RecipeCtx): boolean {
  const r = refineRecipe(id);
  if (m.type !== "refinery" || !r || m.recipe === r.id || altLocked(r, ctx)) return false;
  if (r.tech && ctx.tech && !techDone(ctx.tech, r.tech))
    return ctx.fail(t("plant.refineNeedTech", { name: r.name, tech: TECH_BY_ID.nuclear.name }));
  const around = ctx.around();
  if (around && around !== r.fluid)
    return ctx.fail(t("plant.refineFluidClash", { have: FLUIDS[around].name, need: FLUIDS[r.fluid].name }));
  if (!swap(m, r.id, ctx, "refinery")) return false;
  if (m.fluid !== r.fluid) {
    m.water = 0;
    m.fluid = r.fluid;
  }
  return true;
}

/** Empty a fluid tank: what it held is vented, and it takes whichever fluid fills it next. */
export function drainTank(m: MachineState): boolean {
  if (m.type !== "fluid_tank" || (m.water <= 0 && !m.fluid)) return false;
  m.water = 0;
  m.fluid = null;
  m.flow = 0;
  return true;
}
