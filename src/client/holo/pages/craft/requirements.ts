import { ITEMS, type ItemId } from "../../../../shared/data/items";
import type { Recipe } from "../../../../shared/data/recipes";
import { t } from "../../../../shared/i18n/t";
import { itemLink } from "../../codex/links";
import { C } from "../../HoloUI";
import { label } from "../chrome";
import type { HoloContext } from "../context";

/** REQUISITOS sits between its label and the buttons (y 530): rows from TOP, never below BOTTOM. */
export const REQ = { TOP: 426, BOTTOM: 520, X: 656, W: 588 };

/** Where each of `n` ingredients goes: one per row up to 3, a 2-column grid from 4 on. */
export function requirementCells(n: number): { x: number; y: number; w: number; h: number }[] {
  if (n <= 3) {
    const step = n > 2 ? 32 : 40;
    return Array.from({ length: n }, (_, i) => ({ x: REQ.X, y: 430 + i * step, w: REQ.W, h: 28 }));
  }
  const rows = Math.ceil(n / 2);
  const h = Math.min(32, Math.floor((REQ.BOTTOM - REQ.TOP) / rows));
  const w = (REQ.W - 12) / 2;
  return Array.from({ length: n }, (_, i) => ({
    x: REQ.X + (i % 2) * (w + 12),
    y: REQ.TOP + Math.floor(i / 2) * h,
    w,
    h,
  }));
}

/** REQUISITOS: each ingredient with what you carry against what it takes (green when enough). */
export function requirements(c: HoloContext, r: Recipe) {
  const { ui } = c;
  label(ui, t("holoPages.requirements"), REQ.X, 404);
  const inputs = Object.entries(r.inputs) as [ItemId, number][];
  const cells = requirementCells(inputs.length);
  const grid = inputs.length > 3;
  inputs.forEach(([id, need], i) => {
    const { x, y, w, h } = cells[i]!;
    const have = c.inventory[id] ?? 0;
    const color = have >= need ? C.ok : C.bad;
    itemLink(ui, id, x, y, w, h, grid ? w - 83 : 228);
    if (!grid) {
      ui.itemIcon(id, x, y, 28);
      ui.text(ITEMS[id].name, x + 40, y + 14, { size: 17, maxW: 176 });
      ui.bar(x + 244, y + 8, 220, 12, have / need, color);
      ui.text(`${have} / ${need}`, x + w, y + 14, { size: 17, bold: true, align: "right", color });
      return;
    }
    // Compact: icon, short name, a mini bar under it and the count, all inside the cell.
    ui.fill(x, y + 1, w, h - 3, "rgba(79,224,255,0.04)");
    ui.itemIcon(id, x + 4, y + 4, h - 10);
    ui.text(ITEMS[id].short, x + h, y + h / 2 - 4, { size: 14 });
    ui.bar(x + h, y + h - 8, w - h - 86, 3, have / need, color);
    ui.text(`${have} / ${need}`, x + w - 6, y + h / 2, { size: 14, bold: true, align: "right", color });
  });
}
