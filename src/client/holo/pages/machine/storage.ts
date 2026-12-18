import { ITEMS, type ItemId } from "../../../../shared/data/items";
import { MACHINES } from "../../../../shared/data/machines";
import { t } from "../../../../shared/i18n/t";
import type { Inventory, MachineState } from "../../../../shared/net/protocol";
import { C } from "../../HoloUI";
import { picker, selection } from "../../storage/routes";
import { label } from "../chrome";
import type { HoloContext } from "../context";
import { batchTag } from "../tools/transferBatch";
import { units } from "./common";

const ROWS = 8;

/** Storage: how full it is, what it holds (withdraw each) and what the player carries (store each). */
export function storagePanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  if (picker(c, m)) return;
  const cap = MACHINES[m.type].capacity;
  const used = units(m.items);
  ui.button("op:collect", t("holoMachine.takeAll"), 36, 234, 288, 32, used > 0, C.ok, 15);
  ui.button("op:same", t("holoMachine.storeSame"), 344, 234, 288, 32, used < cap, C.cyan, 15);
  ui.bar(36, 272, 596, 22, used / cap, used >= cap ? C.amber : ITEMS[MACHINES[m.type].item].color);
  ui.text(`${used} / ${cap} u.`, 632, 316, { size: 18, bold: true, align: "right" });
  ui.text(t("holoMachine.storeNote"), 36, 316, { size: 15, color: C.dim });
  list(c, m, t("holoMachine.stored"), m.items, 36, "withdraw", t("holoMachine.withdraw"), true);
  list(c, m, t("holoMachine.yourInv"), c.inventory, 344, "store", t("holoMachine.store"), used < cap);
}

/** One column of items, each with a button (`op:<op>:<item>`): the lot picked of that item, as far as it fits. */
function list(
  c: HoloContext,
  m: MachineState,
  title: string,
  inv: Inventory,
  x: number,
  op: string,
  verb: string,
  on: boolean,
) {
  const { ui } = c;
  const held = (Object.entries(inv) as [ItemId, number][]).filter(([, n]) => n > 0);
  label(ui, title, x, 350);
  if (held.length === 0) ui.text(t("holoMachine.empty"), x, 392, { size: 16, color: C.dim });
  const key = op === "withdraw" ? "stored" : "bag";
  const scroll = selection(c, m.id)[key];
  const first = scroll.fit(String(m.id), held.length, ROWS);
  if (scroll.scrolls) {
    ui.text(`${first + 1}–${first + ROWS} / ${held.length}`, x + 288, 350, { size: 14, align: "right", color: C.cyan });
  }
  const end = scroll.scrolls ? scroll.box.w : 288;
  held.slice(first, first + ROWS).forEach(([item, n], i) => {
    const y = 372 + i * 34;
    ui.itemIcon(item, x, y + 2, 24);
    ui.text(ITEMS[item].short, x + 32, y + 18, { size: 15, maxW: end - 189 });
    ui.text(String(n), x + end - 104, y + 18, { size: 15, bold: true, align: "right" });
    const text = `${verb} ${batchTag(op, m, item, c.inventory)}`.trim();
    ui.button(
      `op:${op}:${item}`,
      text,
      x + end - 96,
      y + 2,
      96,
      28,
      on,
      op === "store" ? C.cyan : C.ok,
      text === verb ? 20 : 13,
    );
  });
  scroll.draw(ui);
}
