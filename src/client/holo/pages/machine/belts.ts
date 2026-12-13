import type { ItemId } from "../../../../shared/data/items";
import { ITEMS } from "../../../../shared/data/items";
import { MACHINES } from "../../../../shared/data/machines";
import { beltTier, machinePorts, portName, portSide } from "../../../../shared/data/ports";
import type { MachineState } from "../../../../shared/net/protocol";
import { BELT_WORD, beltStock } from "../../../../shared/rules/belts";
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
  const ports = machinePorts(m);
  if (ports.length === 0) return;
  const list = c.beltsOf(m.id);
  const have = beltStock(c.inventory);
  label(ui, "CINTAS", 652, 418);
  ports.forEach((port, i) => {
    const y = 434 + i * 100;
    const out = port.kind === "out";
    const where = m.type === "lift" ? ` · ${portSide(m, i)}` : "";
    ui.text(`${out ? "SALIDA" : "ENTRADA"}${where}`, 652, y + 16, {
      size: 14,
      bold: true,
      color: out ? C.cyan : C.amber,
    });
    const b = list.find((b) => (b.from === m.id && b.fromPort === i) || (b.to === m.id && b.toPort === i));
    if (b) {
      const other = c.machineById(b.from === m.id ? b.to : b.from);
      const name = other ? `${MACHINES[other.type].name.split(" ")[0]} #${other.id}` : "—";
      ui.text(`${out ? "→" : "←"} ${name} · ${b.length.toFixed(0)} m`, 652, y + 40, { size: 15 });
      const riding = b.items.length > 0 ? ` · ${b.items.length} en tránsito` : "";
      ui.text(`${b.cost} ${BELT_WORD[beltTier(b.tier)]}${riding}`, 652, y + 60, { size: 13, color: C.dim });
      ui.button(`unbelt:${b.id}`, `QUITAR +${b.cost}`, 776, y + 2, 126, 28, true, C.amber);
    } else {
      ui.text("Libre", 652, y + 40, { size: 15, color: C.dim });
      const text = have > 0 ? `TENDER CINTA · ${have}` : "SIN CINTAS";
      ui.button(`lay:${i}`, text, 652, y + 50, 250, 36, have > 0, ITEMS.belt.color);
    }
  });
}

/**
 * Compact belt rows for machines with three or more mouths: per mouth its name,
 * its belt (or "Libre") and a button to take it up or lay one. In a column of
 * width `w` from (x, y0); a narrow column moves the side to the second line.
 */
export function portRows(c: HoloContext, m: MachineState, x: number, y0: number, w: number) {
  const { ui } = c;
  const list = c.beltsOf(m.id);
  const have = beltStock(c.inventory);
  const wide = w >= 300;
  const ports = machinePorts(m);
  label(ui, `CINTAS · ${list.length} / ${ports.length}`, x, y0 - 16);
  ports.forEach((port, i) => {
    const y = y0 + i * 58;
    const out = port.kind === "out";
    const side = portSide(m, i);
    ui.text(wide ? `${portName(m, i)} · ${side}` : portName(m, i), x, y + 16, {
      size: 14,
      bold: true,
      color: out ? C.cyan : C.amber,
    });
    const bx = x + w - 104;
    const b = list.find((b) => onPort(b, m.id, i));
    if (b) {
      const other = c.machineById(b.from === m.id ? b.to : b.from);
      const who = other ? `${MACHINES[other.type].name.split(" ")[0]} #${other.id}` : "—";
      const riding = b.items.length > 0 ? ` · ${b.items.length} en tránsito` : "";
      ui.text(`${out ? "→" : "←"} ${who} · ${b.length.toFixed(0)} m${riding}`, x, y + 38, { size: 14 });
      ui.button(`unbelt:${b.id}`, `QUITAR +${b.cost}`, bx, y + 2, 104, 26, true, C.amber);
    } else {
      ui.text(wide ? "Libre" : `Libre · ${side}`, x, y + 38, { size: 14, color: C.dim });
      ui.button(`lay:${i}`, have > 0 ? "TENDER" : "SIN CINTAS", bx, y + 2, 104, 26, have > 0, ITEMS.belt.color);
    }
  });
}

export const onPort = (b: { from: number; fromPort: number; to: number; toPort: number }, id: number, port: number) =>
  (b.from === id && b.fromPort === port) || (b.to === id && b.toPort === port);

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
