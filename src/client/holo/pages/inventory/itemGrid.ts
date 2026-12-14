import { ITEMS } from "../../../../shared/data/items";
import { t } from "../../../../shared/i18n/t";
import { C } from "../../HoloUI";
import { label } from "../chrome";
import { type HoloContext, heldItems, kindTag } from "../context";
import { ScrollList } from "../scroll/scrollList";

/** Slots: 4 to a row, one row every ROW px, in a window that never reaches the footer (y 136..656). */
const COLS = 4;
const SLOT = { w: 138, h: 120, dx: 150 };
const ROW = 130;
export const ITEM_GRID = new ScrollList("items", { x: 32, y: 136, w: COLS * SLOT.dx - (SLOT.dx - SLOT.w), h: 520 });
const VISIBLE_ROWS = Math.floor((ITEM_GRID.box.h + ROW - SLOT.h) / ROW);

/** CARGA: a slot per item carried, scrolled a row at a time by the wheel or ▲ / ▼ when they don't all fit. */
export function itemGrid({ ui, sel, inventory }: HoloContext) {
  const held = heldItems(inventory);
  const total = held.reduce((n, id) => n + (inventory[id] ?? 0), 0);
  label(ui, t("holoPagesMore.gridHead", { n: total, types: held.length }), 36, 110);
  if (held.length === 0) ui.text(t("holoPagesMore.emptyInv"), 40, 170, { size: 20, color: C.dim });
  const first = ITEM_GRID.fit("held", Math.ceil(held.length / COLS), VISIBLE_ROWS);
  held.slice(first * COLS, (first + VISIBLE_ROWS) * COLS).forEach((id, i) => {
    const x = ITEM_GRID.box.x + (i % COLS) * SLOT.dx;
    const y = ITEM_GRID.box.y + Math.floor(i / COLS) * ROW;
    const { w, h } = SLOT;
    const def = ITEMS[id];
    const n = inventory[id] ?? 0;
    const active = sel.item === id;
    const hot = ui.region(`item:${id}`, x, y, w, h);
    ui.fill(x, y, w, h, active ? "rgba(79,224,255,0.2)" : hot ? "rgba(79,224,255,0.1)" : "rgba(79,224,255,0.04)");
    ui.stroke(x, y, w, h, active ? C.cyan : C.faint, active ? 2 : 1);
    if (active) ui.brackets(x - 4, y - 4, w + 8, h + 8, C.cyan, 12, 2);
    ui.itemIcon(id, x + 12, y + 12, 50);
    ui.text(kindTag(def), x + w - 14, y + 20, { size: 12, bold: true, align: "right", color: C.dim });
    ui.text(String(n), x + w - 14, y + 74, { size: 32, bold: true, align: "right" });
    ui.text(def.short, x + 14, y + 100, { size: 16 });
    ui.bar(x + 14, y + 111, w - 28, 3, n / def.stackSize, def.color);
  });
  ITEM_GRID.draw(ui);
}
