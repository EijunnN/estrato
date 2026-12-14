import { manufactureRecipe } from "../../shared/data/production/manufacturing";
import { TECHS, techDone } from "../../shared/data/tech";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { altLocked, type RecipeCtx, swap } from "../refining/recipeOps";

/**
 * Pick a manufacturer's recipe. The research must allow it (núcleo de propulsión: Energía Nuclear); the old
 * ingredients go back to the player (all of them, or the change is refused) and what it made stays to collect.
 */
export function manufacturerRecipe(m: MachineState, id: unknown, ctx: RecipeCtx): boolean {
  const r = manufactureRecipe(id);
  if (m.type !== "manufacturer" || !r || m.recipe === r.id || altLocked(r, ctx)) return false;
  if (r.tech && ctx.tech && !techDone(ctx.tech, r.tech)) {
    const tech = TECHS.find((t) => t.id === r.tech)?.name ?? r.tech;
    return ctx.fail(t("plant.refineNeedTech", { name: r.name, tech }));
  }
  return swap(m, r.id, ctx, "manufacturer");
}
