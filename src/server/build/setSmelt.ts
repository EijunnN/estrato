import type { ItemId } from "../../shared/data/items";
import { smeltRecipe } from "../../shared/data/production/smelting";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";

interface SmeltCtx {
  /** Hands items to the player who asked: all of them, or none (false) when they do not fit. */
  giveBack(items: Array<[ItemId, number]>): boolean;
  fail(reason: string): false;
}

/**
 * Pick what a smelter smelts. Ore of another recipe waiting inside goes back to the player, so the change never
 * leaves the smelter stuck; without room for it the change is refused and says why. What it made stays to collect.
 */
export function setSmelt(m: MachineState, id: unknown, ctx: SmeltCtx): boolean {
  const r = smeltRecipe(id);
  if (!r || m.recipe === r.id) return false;
  const old = (Object.entries(m.input) as Array<[ItemId, number]>).filter(([item, n]) => n > 0 && item !== r.input);
  if (old.length && !ctx.giveBack(old)) return ctx.fail(t("works.noRoomForOre"));
  for (const [item] of old) delete m.input[item];
  m.progress = 0;
  m.recipe = r.id;
  return true;
}
