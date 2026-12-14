import type { ItemId } from "../../../../shared/data/items";
import { ITEMS } from "../../../../shared/data/items";
import { MACHINES } from "../../../../shared/data/machines";
import { beltTier, machinePorts, portName, portSide } from "../../../../shared/data/ports";
import { t } from "../../../../shared/i18n/t";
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
  label(ui, t("holoMachine.beltsLabel"), 652, 418);
  ports.forEach((port, i) => {
    const y = 434 + i * 100;
    const out = port.kind === "out";
    const where = m.type === "lift" ? ` · ${portSide(m, i)}` : "";
    ui.text(`${t(out ? "status.portOut" : "status.portIn")}${where}`, 652, y + 16, {
      size: 14,
      bold: true,
      color: out ? C.cyan : C.amber,
    });
    const b = list.find((b) => (b.from === m.id && b.fromPort === i) || (b.to === m.id && b.toPort === i));
    if (b) {
      const other = c.machineById(b.from === m.id ? b.to : b.from);
      const name = other ? `${MACHINES[other.type].name.split(" ")[0]} #${other.id}` : "—";
      ui.text(`${out ? "→" : "←"} ${name} · ${b.length.toFixed(0)} m`, 652, y + 40, { size: 15 });
      const riding = b.items.length > 0 ? t("holoMachine.transit", { n: b.items.length }) : "";
      ui.text(`${b.cost} ${BELT_WORD[beltTier(b.tier)]}${riding}`, 652, y + 60, { size: 13, color: C.dim });
      ui.button(`unbelt:${b.id}`, t("holoMachine.remove", { n: b.cost }), 776, y + 2, 126, 28, true, C.amber);
    } else {
      ui.text(t("holoMachine.free"), 652, y + 40, { size: 15, color: C.dim });
      const text = have > 0 ? t("holoMachine.layBelt", { n: have }) : t("holoMachine.noBelts");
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
  label(ui, t("holoMachine.beltsCount", { n: list.length, max: ports.length }), x, y0 - 16);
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
      const riding = b.items.length > 0 ? t("holoMachine.transit", { n: b.items.length }) : "";
      ui.text(`${out ? "→" : "←"} ${who} · ${b.length.toFixed(0)} m${riding}`, x, y + 38, { size: 14 });
      ui.button(`unbelt:${b.id}`, t("holoMachine.remove", { n: b.cost }), bx, y + 2, 104, 26, true, C.amber);
    } else {
      ui.text(wide ? t("holoMachine.free") : `${t("holoMachine.free")} · ${side}`, x, y + 38, {
        size: 14,
        color: C.dim,
      });
      ui.button(
        `lay:${i}`,
        t(have > 0 ? "holoMachine.lay" : "holoMachine.noBelts"),
        bx,
        y + 2,
        104,
        26,
        have > 0,
        ITEMS.belt.color,
      );
    }
  });
}

export const onPort = (b: { from: number; fromPort: number; to: number; toPort: number }, id: number, port: number) =>
  (b.from === id && b.fromPort === port) || (b.to === id && b.toPort === port);

/** Belt support: what it is carrying across, if anything. */
export function supportPanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  label(ui, t("holoMachine.onSupport"), 36, 250);
  const held = (Object.keys(m.items) as ItemId[]).find((id) => (m.items[id] ?? 0) > 0);
  if (held) {
    ui.itemIcon(held, 36, 272, 56);
    ui.text(ITEMS[held].name, 108, 306, { size: 20, bold: true });
  } else ui.text(t("holoMachine.supportEmpty"), 36, 290, { size: 17, color: C.dim });
  ui.wrap(t("holoMachine.supportNote"), 36, 380, 596, 24, { size: 16, color: C.dim });
}

/** What dismantling gives back, as the note under the DISMANTLE button reads. */
export function returnNote(c: HoloContext, m: MachineState) {
  const extra =
    c.beltsOf(m.id).length > 0
      ? t("holoMachine.withBelts")
      : c.pipesOf(m.id).length > 0
        ? t("holoMachine.withPipes")
        : "";
  const one =
    m.type === "support"
      ? t("holoMachine.oneBelt")
      : m.type === "pipe_support"
        ? t("holoMachine.onePipe")
        : m.type === "rail_pillar"
          ? t("holoMachine.oneTrack")
          : null;
  if (one) return t("holoMachine.retOne", { one, extra });
  const back =
    MACHINES[m.type].maxLinks === 0
      ? t("holoMachine.backStore")
      : t(m.hasDrone ? "holoMachine.backLinksDrone" : "holoMachine.backLinks");
  return t("holoMachine.retKit", { back, extra });
}
