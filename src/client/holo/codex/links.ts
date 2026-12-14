import { codexOf } from "../../../shared/codex/itemCodex";
import type { ItemId } from "../../../shared/data/items";
import { t } from "../../../shared/i18n/t";
import { C, type HoloUI } from "../HoloUI";
import { label } from "../pages/chrome";

export function itemLink(ui: HoloUI, item: ItemId, x: number, y: number, w: number, h: number, mark = w - 14) {
  const hot = ui.region(`codex:${item}`, x, y, w, h);
  if (hot) ui.fill(x, y, w, h, "rgba(79,224,255,.14)");
  ui.text("?", x + mark, y + h / 2, { size: 16, bold: true, color: hot ? C.text : C.cyan, align: "center" });
}

export function inventorySummary(ui: HoloUI, item: ItemId) {
  const { chain, uses } = codexOf(item);
  label(ui, t("holo.cxHow"), 656, 418);
  ui.wrap(chain, 656, 446, 584, 22, { size: 17 });
  label(ui, t("holo.cxUsedFor"), 656, 498);
  uses.slice(0, 3).forEach((u, i) => {
    const y = 523 + i * 24;
    ui.text(u.label, 656, y, { size: 16, maxW: 380 });
    ui.text(u.detail, 1244, y, { size: 14, color: C.dim, align: "right", maxW: 190 });
    if (u.item && u.item !== item) itemLink(ui, u.item, 652, y - 12, 592, 24, 391);
  });
}
