import { type Blueprint, countPieces } from "../../../shared/blueprints/blueprint";
import { blueprintCost } from "../../../shared/blueprints/transform";
import { ITEMS, type ItemId } from "../../../shared/data/items";
import { t } from "../../../shared/i18n/t";
import { itemLink } from "../codex/links";
import { C } from "../HoloUI";
import { label } from "../pages/chrome";
import type { Page } from "../pages/context";

const costs = new WeakMap<Blueprint, [ItemId, number][]>();
function rows(bp: Blueprint) {
  if (!costs.has(bp)) costs.set(bp, Object.entries(blueprintCost(bp)) as [ItemId, number][]);
  return costs.get(bp)!;
}
const clamp = (n: number, max: number) => Math.max(0, Math.min(n, max));
export const blueprintPage: Page = {
  get hint() {
    return t("holo.bpHint");
  },
  draw({ ui, blueprints: b, inventory, map }) {
    const bp = b.current;
    label(ui, t("holo.bpHead", { n: b.list.length }), 42, 118);
    ui.button("capture", t("holo.bpCapture"), 42, 149, 264, 49);
    ui.button("import", t("holo.bpImport"), 318, 149, 238, 49, true, C.cyan, 17);
    ui.fill(580, 110, 1, 535, C.faint);
    if (!bp) {
      ui.text(t("holo.bpNone"), 44, 256, { size: 23 });
      label(ui, t("holo.bpHow"), 615, 162);
      (["holo.bpHow1", "holo.bpHow2", "holo.bpHow3", "", "holo.bpLimits"] as const).forEach((v, i) => {
        ui.text(v && t(v), 615, 215 + i * 37, { color: i === 4 ? C.cyan : C.text });
      });
      return;
    }
    b.scroll = clamp(b.scroll, b.list.length - 6);
    b.list.slice(b.scroll, b.scroll + 6).forEach((p, i) => {
      const y = 216 + i * 71;
      const hot = ui.region(`bp:${p.id}`, 42, y, 514, 64);
      ui.fill(42, y, 514, 64, p === bp ? "rgba(66,218,255,.21)" : hot ? C.faint : "rgba(39,153,185,.08)");
      if (p === bp) ui.fill(42, y, 4, 64, C.cyan);
      ui.text(p.name, 60, y + 19, { size: 20, bold: true, color: p === bp ? C.cyan : C.text, maxW: 460 });
      const total = rows(p).reduce((sum, [, n]) => sum + n, 0);
      ui.text(t("holo.bpRow", { pieces: countPieces(p), machines: p.machines.length, total }), 60, y + 45, {
        size: 16,
      });
    });
    if (b.list.length > 6) ui.fill(560, 216 + (426 * b.scroll) / b.list.length, 4, (426 * 6) / b.list.length, C.cyan);
    ui.text(bp.name, 612, 134, { size: 30, bold: true, maxW: 430 });
    map.tasks.buttons(ui, `b:${bp.id}`, 1074, 119);
    ui.text(
      t("holo.bpBy", {
        author: bp.author,
        s: bp.structures.length,
        b: bp.belts.length,
        p: bp.pipes.length,
        c: bp.cables.length,
      }),
      613,
      173,
      { size: 16, maxW: 610 },
    );
    const cost = rows(bp);
    b.costScroll = clamp(b.costScroll, cost.length - 10);
    label(ui, t("holo.bpMaterials"), 613, 218);
    ui.text(
      cost.length > 10
        ? t("holo.bpRange", { a: b.costScroll + 1, b: b.costScroll + 10, n: cost.length })
        : t("holo.bpHaveReq"),
      1224,
      218,
      { size: 14, align: "right", color: C.dim },
    );
    cost.slice(b.costScroll, b.costScroll + 10).forEach(([item, n], i) => {
      const have = inventory[item] ?? 0,
        y = 264 + i * 29;
      itemLink(ui, item, 610, y - 14, 614, 28, 312);
      ui.text(ITEMS[item].name, 614, y, { size: 18 });
      ui.text(`${have}   /   ${n}`, 1224, y, { size: 18, bold: true, color: have >= n ? C.ok : C.bad, align: "right" });
    });
    ui.text(t("holo.bpNote"), 614, 559, { size: 16, color: C.dim });
    ui.button("stamp", t("holo.bpStamp"), 613, 589, 196, 54, true, C.ok);
    ui.button("copy", t("holo.bpCopy"), 822, 589, 215, 54, true, C.cyan, 17);
    ui.button(
      "delete",
      b.confirm === bp.id ? t("holo.bpConfirm") : t("holo.bpDelete"),
      1050,
      589,
      179,
      54,
      true,
      C.bad,
      17,
    );
  },
  pointer({ blueprints: b }, p) {
    if (!p.wheel) return {};
    if (p.x < 580) b.scroll += p.wheel;
    else b.costScroll += p.wheel;
    return { redraw: true };
  },
  click(id, { blueprints: b, map }) {
    if (b.current && map.tasks.click(id, `b:${b.current.id}`)) return null;
    const bp = b.current;
    if (id !== "delete") b.confirm = "";
    if (id.startsWith("bp:")) {
      b.selected = id.slice(3);
      b.costScroll = 0;
    }
    if (id === "capture") return { t: "blueprint" };
    if (id === "import") void b.import();
    if (bp && id === "stamp") return { t: "blueprint", bp };
    if (bp && id === "copy") void b.copy(bp);
    if (bp && id === "delete") b.delete(bp);
    return null;
  },
};
