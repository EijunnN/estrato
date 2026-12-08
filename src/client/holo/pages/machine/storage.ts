import { ITEMS, type ItemId } from "../../../../shared/data/items";
import { MACHINES } from "../../../../shared/data/machines";
import type { Inventory, MachineState } from "../../../../shared/net/protocol";
import { C } from "../../HoloUI";
import { label } from "../chrome";
import type { HoloContext } from "../context";
import { units } from "./common";

const ROWS = 7;

/** Storage: how full it is, what it holds (withdraw each) and what the player carries (store each). */
export function storagePanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  const cap = MACHINES.storage.capacity;
  const used = units(m.items);
  label(ui, "OCUPACIÓN", 36, 250);
  ui.bar(36, 272, 596, 22, used / cap, used >= cap ? C.amber : ITEMS.storage.color);
  ui.text(`${used} / ${cap} u.`, 632, 316, { size: 18, bold: true, align: "right" });
  ui.text("Lo que guardes aquí lo puede retirar todo el equipo.", 36, 316, { size: 15, color: C.dim });
  list(c, "GUARDADO", m.items, 36, "withdraw", "RETIRAR", true);
  list(c, "TU INVENTARIO", c.inventory, 344, "store", "GUARDAR", used < cap);
}

/** One column of items, each with a button (`op:<op>:<item>`): all of that item, as far as it fits. */
function list(c: HoloContext, title: string, inv: Inventory, x: number, op: string, verb: string, enabled: boolean) {
  const { ui } = c;
  const held = (Object.entries(inv) as [ItemId, number][]).filter(([, n]) => n > 0);
  label(ui, title, x, 350);
  if (held.length === 0) ui.text("Vacío", x, 392, { size: 16, color: C.dim });
  held.slice(0, ROWS).forEach(([item, n], i) => {
    const y = 372 + i * 34;
    ui.itemIcon(item, x, y + 2, 24);
    ui.text(ITEMS[item].short, x + 32, y + 18, { size: 15 });
    ui.text(String(n), x + 184, y + 18, { size: 15, bold: true, align: "right" });
    ui.button(`op:${op}:${item}`, verb, x + 192, y + 2, 96, 28, enabled, op === "store" ? C.cyan : C.ok);
  });
  if (held.length > ROWS) ui.text(`+${held.length - ROWS} más`, x, 372 + ROWS * 34 + 16, { size: 14, color: C.dim });
}
