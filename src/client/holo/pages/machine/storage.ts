import { ITEMS, type ItemId } from "../../../../shared/data/items";
import { MACHINES } from "../../../../shared/data/machines";
import type { Inventory, MachineState } from "../../../../shared/net/protocol";
import { C } from "../../HoloUI";
import { label } from "../chrome";
import type { HoloContext } from "../context";
import { batchTag } from "../tools/transferBatch";
import { units } from "./common";

const ROWS = 7;

/** Storage: how full it is, what it holds (withdraw each) and what the player carries (store each). */
export function storagePanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  const cap = MACHINES.storage.capacity;
  const used = units(m.items);
  ui.button("op:collect", "RECOGER TODO", 36, 234, 288, 32, used > 0, C.ok, 15);
  ui.button("op:same", "GUARDAR IGUALES", 344, 234, 288, 32, used < cap, C.cyan, 15);
  ui.bar(36, 272, 596, 22, used / cap, used >= cap ? C.amber : ITEMS.storage.color);
  ui.text(`${used} / ${cap} u.`, 632, 316, { size: 18, bold: true, align: "right" });
  ui.text("Lo que guardes aquí lo puede retirar todo el equipo.", 36, 316, { size: 15, color: C.dim });
  list(c, m, "GUARDADO", m.items, 36, "withdraw", "RETIRAR", true);
  list(c, m, "TU INVENTARIO", c.inventory, 344, "store", "GUARDAR", used < cap);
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
  if (held.length === 0) ui.text("Vacío", x, 392, { size: 16, color: C.dim });
  held.slice(0, ROWS).forEach(([item, n], i) => {
    const y = 372 + i * 34;
    ui.itemIcon(item, x, y + 2, 24);
    ui.text(ITEMS[item].short, x + 32, y + 18, { size: 15 });
    ui.text(String(n), x + 184, y + 18, { size: 15, bold: true, align: "right" });
    const text = `${verb} ${batchTag(op, m, item, c.inventory)}`.trim();
    ui.button(
      `op:${op}:${item}`,
      text,
      x + 192,
      y + 2,
      96,
      28,
      on,
      op === "store" ? C.cyan : C.ok,
      text === verb ? 20 : 13,
    );
  });
  if (held.length > ROWS) ui.text(`+${held.length - ROWS} más`, x, 372 + ROWS * 34 + 16, { size: 14, color: C.dim });
}
