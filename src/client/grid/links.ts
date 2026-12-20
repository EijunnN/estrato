import { ITEMS } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { spanMeters } from "../../shared/rules/wiring";
import { C } from "../holo/HoloUI";
import { label } from "../holo/pages/chrome";
import type { HoloContext } from "../holo/pages/context";
/** Right column: this machine's cables (each can be removed) and the button to run a new one. */
export function cables(c: HoloContext, m: MachineState) {
  const { ui } = c;
  const list = c.cablesOf(m.id);
  const max = MACHINES[m.type].maxLinks;
  if (max === 0) return;
  label(ui, t("holoMachine.cablesLabel", { n: list.length, max }), 922, 432);
  const step = max > 4 ? 24 : 34; // a tower's six cables in tighter rows
  const page = Math.min(Math.max(0, c.sel.wirePage ?? 0), Math.max(0, Math.ceil(list.length / 6) - 1));
  if (list.length > 6) {
    ui.button(`grid:links:${page - 1}`, "‹", 1160, 407, 38, 31, page > 0);
    ui.button(`grid:links:${page + 1}`, "›", 1205, 407, 38, 31, (page + 1) * 6 < list.length);
  }
  list.slice(page * 6, page * 6 + 6).forEach((cb, i) => {
    const y = 448 + i * step;
    const other = c.machineById(cb.a === m.id ? cb.b : cb.a);
    const name = other ? `${MACHINES[other.type].name.split(" ")[0]} #${other.id}` : "—";
    const meters = other ? spanMeters(m, other).toFixed(0) : "?";
    ui.text(`→ ${name} · ${meters} m`, 922, y + step / 2 + 3, { size: 15 });
    ui.button(`unwire:${cb.id}`, t("holoMachine.remove", { n: cb.cost }), 1140, y + 2, 104, step - 6, true, C.amber);
  });
  const have = c.inventory.cable ?? 0;
  const free = list.length < max;
  const text = free ? t("holoMachine.layCable", { n: have }) : t("holoMachine.noLinks");
  ui.button("wire", text, 922, 596, 322, 44, free && have > 0, ITEMS.cable.color);
}
