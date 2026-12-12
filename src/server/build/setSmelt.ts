import { smeltRecipe } from "../../shared/data/production/smelting";
import type { MachineState } from "../../shared/net/protocol";
import { total } from "../machines/consumers";
export function setSmelt(m: MachineState, id: unknown, fail: (reason: string) => false) {
  const r = smeltRecipe(id);
  if (!r || (total(m.input) && m.recipe !== r.id)) return fail("Vacía la fundidora antes de cambiar de mineral");
  if (m.recipe !== r.id) m.progress = 0;
  m.recipe = r.id;
  return true;
}
