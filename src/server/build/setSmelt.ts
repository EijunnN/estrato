import { smeltRecipe } from "../../shared/data/production/smelting";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { total } from "../machines/consumers";
export function setSmelt(m: MachineState, id: unknown, fail: (reason: string) => false) {
  const r = smeltRecipe(id);
  if (!r || (total(m.input) && m.recipe !== r.id)) return fail(t("works.emptyFurnaceFirst"));
  if (m.recipe !== r.id) m.progress = 0;
  m.recipe = r.id;
  return true;
}
