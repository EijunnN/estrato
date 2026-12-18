import { ITEMS, type ItemId } from "../../../shared/data/items";
import { t } from "../../../shared/i18n/t";
import type { MachineState } from "../../../shared/net/protocol";
import { beltStock } from "../../../shared/rules/belts";
import { isStore, lanes } from "../../../shared/storage/types";
import { C } from "../HoloUI";
import type { HoloContext } from "../pages/context";

import { ScrollList } from "../pages/scroll/scrollList";
import type { HoloPointer } from "../pageTypes";

export function storagePointer(c: HoloContext, p: HoloPointer) {
  const s = c.sel.warehouse;
  if (!s || s.id !== c.sel.machine || s.port !== undefined) return {};
  return { redraw: s.stored.wheel(p) || s.bag.wheel(p) };
}

export function selection(c: HoloContext, id: number) {
  if (c.sel.warehouse?.id !== id)
    c.sel.warehouse = {
      id,
      page: 0,
      stored: new ScrollList("outlet:stored", { x: 36, y: 370, w: 262, h: 272 }),
      bag: new ScrollList("outlet:bag", { x: 344, y: 370, w: 262, h: 272 }),
    };
  return c.sel.warehouse;
}

/** One row per lane. The physical stripes above each lip match its number. */
export function routes(c: HoloContext, m: MachineState) {
  if (!isStore(m.type)) return;
  const n = lanes[m.type];
  const { ui } = c;
  const belts = c.beltsOf(m.id);
  const have = beltStock(c.inventory) > 0;
  const sel = selection(c, m.id);
  const headings = [
    t("holoMachine.warehouseInput"),
    t("holoMachine.warehouseOutput"),
    t("holoMachine.warehouseFilter"),
    t("holoMachine.warehousePriority"),
  ];
  const xs = [652, 774, 896, 1126];
  for (const [i, v] of headings.entries()) ui.text(v, xs[i]!, 438, { size: 14, bold: true, color: C.dim });
  for (let i = 0; i < n; i++) {
    const y = 452 + 32 * i;
    for (const out of [false, true]) {
      const port = out ? i + n : i;
      const b = belts.find((v) => (out ? v.from === m.id && v.fromPort === port : v.to === m.id && v.toPort === port));
      const name = b ? t("holoMachine.remove", { n: b.cost }) : t("holoMachine.lay");
      ui.button(
        b ? `unbelt:${b.id}` : `lay:${port}`,
        `${i + 1} · ${name}`,
        out ? 774 : 652,
        y,
        114,
        27,
        !!b || have,
        out ? C.cyan : C.amber,
        13,
      );
    }
    const cfg = m.outlets?.[i];
    const rule = cfg?.item ?? "any";
    const title =
      rule === "any"
        ? t("holoMachine.warehouseAny")
        : rule === "none"
          ? t("holoMachine.warehouseClose")
          : ITEMS[rule].name;
    ui.button(
      `outlet:${i}`,
      title,
      896,
      y,
      222,
      27,
      true,
      sel.port === i ? C.ok : rule === "none" ? C.bad : C.cyan,
      14,
    );
    ui.button(
      `op:priority:${i}`,
      t(cfg?.priority ? "holoMachine.warehouseHigh" : "holoMachine.warehouseNormal"),
      1126,
      y,
      118,
      27,
      n > 1,
      cfg?.priority ? C.amber : C.cyan,
      14,
    );
  }
  ui.text(t("holoMachine.warehouseHint"), 652, 465 + 32 * n, { size: 14, color: C.dim });
}

export function picker(c: HoloContext, m: MachineState) {
  const s = selection(c, m.id);
  if (s.port === undefined) return false;
  const { ui } = c;
  const held = (item: ItemId) => Number(!!m.items[item] || !!c.inventory[item]);
  const ids = (Object.keys(ITEMS) as ItemId[]).sort(
    (a, b) => held(b) - held(a) || ITEMS[a].name.localeCompare(ITEMS[b].name),
  );
  const pages = Math.ceil(ids.length / 24);
  const action = `op:outlet:${s.port}:`;
  ui.text(`${t("holoMachine.warehouseOutput")} ${s.port + 1}`, 36, 251, { size: 17, bold: true, color: C.cyan });
  ui.button(`${action}any`, t("holoMachine.warehouseAny"), 185, 234, 130, 32, true, C.ok);
  ui.button(`${action}none`, t("holoMachine.warehouseClose"), 322, 234, 130, 32, true, C.bad);
  ui.button("outlet:back", `← ${t("holoMachine.warehouseBack")}`, 459, 234, 173, 32, true, C.cyan);
  ids.slice(s.page * 24, s.page * 24 + 24).forEach((item, i) => {
    const x = 36 + (i % 3) * 200,
      y = 282 + Math.floor(i / 3) * 40;
    ui.itemIcon(item, x, y + 2, 27);
    ui.button(action + item, ITEMS[item].short, x + 31, y, 161, 31, true, held(item) ? C.ok : C.cyan, 14);
  });
  pager(c, s.page, pages, 224);
  return true;
}
function pager(c: HoloContext, page: number, pages: number, x: number) {
  if (pages < 2) return;
  c.ui.button(`outlet:page:-1`, "‹", x, 615, 46, 28, page > 0, C.cyan);
  c.ui.text(`${page + 1} / ${pages}`, x + 100, 630, { size: 15, align: "center" });
  c.ui.button(`outlet:page:1`, "›", x + 154, 615, 46, 28, page + 1 < pages, C.cyan);
}

export function outletClick(c: HoloContext, id: number, button: string) {
  const s = selection(c, id);
  const [, key, step] = button.split(":");
  if (s.bag.click(button) || s.stored.click(button)) return;
  if (key === "page") s[key] = Math.max(0, s[key] + Number(step));
  else {
    s.port = key === "back" ? undefined : Number(key);
    s.page = 0;
  }
}
