import type { Blueprint } from "../../shared/blueprints/blueprint";
import { blueprintCost } from "../../shared/blueprints/transform";
import { ITEMS } from "../../shared/data/items";
import { RECIPE_BY_ID } from "../../shared/data/recipes";
import { t } from "../../shared/i18n/t";
import type { Inventory } from "../../shared/net/protocol";
import { entries } from "../../shared/vehicles/rover";
import { C, type HoloUI } from "../holo/HoloUI";
export class Tasks {
  counts = new Map<string, number>();
  change(key: string, delta: number) {
    const n = Math.min(999, (this.counts.get(key) ?? 0) + delta);
    if (n > 0) this.counts.set(key, n);
    else this.counts.delete(key);
  }
  totals(bps: Blueprint[]) {
    const total: Inventory = {};
    const names: string[] = [];
    for (const [key, n] of this.counts) {
      const recipe = key.startsWith("r:") ? RECIPE_BY_ID.get(key.slice(2)) : undefined;
      const bp = key.startsWith("b:") ? bps.find((b) => b.id === key.slice(2)) : undefined;
      if (!recipe && !bp) {
        this.counts.delete(key);
        continue;
      }
      names.push(recipe ? `${n * recipe.count} × ${ITEMS[recipe.output].short}` : `${n} × ${bp?.name}`);
      for (const [item, q] of entries(recipe?.inputs ?? blueprintCost(bp!))) total[item] = (total[item] ?? 0) + q * n;
    }
    return { names, total };
  }
  buttons(ui: HoloUI, key: string, x: number, y: number) {
    const n = this.counts.get(key) ?? 0;
    ui.button("task-", "−", x, y, 34, 31, n > 0, C.amber, 20);
    ui.button("task+", n ? t("hudMore.taskAddN", { n }) : t("hudMore.taskAdd"), x + 39, y, 115, 31, true, C.cyan, 15);
  }
  click(id: string, key: string) {
    if (id !== "task+" && id !== "task-") return false;
    this.change(key, id === "task+" ? 1 : -1);
    return true;
  }
}
