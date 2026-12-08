import type { ItemId } from "../../../../shared/data/items";
import { ITEMS } from "../../../../shared/data/items";
import { MACHINES } from "../../../../shared/data/machines";
import type { MachineState } from "../../../../shared/net/protocol";
import { C } from "../../HoloUI";
import { label } from "../chrome";
import type { HoloContext } from "../context";

/**
 * Middle column, under the preview: one row per item port of the machine,
 * with the belt on it (and a button to take it up) or, if free, the button
 * to lay one from there.
 */
export function beltPorts(c: HoloContext, m: MachineState) {
  const { ui } = c;
  const ports = MACHINES[m.type].ports;
  if (ports.length === 0) return;
  const list = c.beltsOf(m.id);
  const have = c.inventory.belt ?? 0;
  label(ui, "CINTAS", 652, 418);
  ports.forEach((port, i) => {
    const y = 434 + i * 100;
    const out = port.kind === "out";
    ui.text(out ? "SALIDA" : "ENTRADA", 652, y + 16, { size: 14, bold: true, color: out ? C.cyan : C.amber });
    const b = list.find((b) => (b.from === m.id && b.fromPort === i) || (b.to === m.id && b.toPort === i));
    if (b) {
      const other = c.machineById(b.from === m.id ? b.to : b.from);
      const name = other ? `${MACHINES[other.type].name.split(" ")[0]} #${other.id}` : "—";
      ui.text(`${out ? "→" : "←"} ${name} · ${b.length.toFixed(0)} m`, 652, y + 40, { size: 15 });
      const riding = b.items.length > 0 ? ` · ${b.items.length} en tránsito` : "";
      ui.text(`${b.cost} cintas${riding}`, 652, y + 60, { size: 13, color: C.dim });
      ui.button(`unbelt:${b.id}`, `QUITAR +${b.cost}`, 776, y + 2, 126, 28, true, C.amber);
    } else {
      ui.text("Libre", 652, y + 40, { size: 15, color: C.dim });
      const text = have > 0 ? `TENDER CINTA · ${have}` : "SIN CINTAS";
      ui.button(`lay:${i}`, text, 652, y + 50, 250, 36, have > 0, ITEMS.belt.color);
    }
  });
}

/** Belt support: what it is carrying across, if anything. */
export function supportPanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  label(ui, "EN EL SOPORTE", 36, 250);
  const held = (Object.keys(m.items) as ItemId[]).find((id) => (m.items[id] ?? 0) > 0);
  if (held) {
    ui.itemIcon(held, 36, 272, 56);
    ui.text(ITEMS[held].name, 108, 306, { size: 20, bold: true });
  } else ui.text("Vacío · pasa los objetos de un tramo al siguiente", 36, 290, { size: 17, color: C.dim });
  ui.wrap(
    "Un soporte une dos tramos de cinta. Si lo dejas sin cintas, desmóntalo y recuperas la cinta.",
    36,
    380,
    596,
    24,
    { size: 16, color: C.dim },
  );
}
