import { ITEMS, type ItemId } from "../../../../shared/data/items";
import { MACHINES } from "../../../../shared/data/machines";
import type { MachineState } from "../../../../shared/net/protocol";
import { coverage, type NetworkStats } from "../../../../shared/rules/network";
import { C } from "../../HoloUI";
import { label } from "../chrome";
import type { HoloContext } from "../context";
import { netLine, powerBlock, rows } from "./common";

const FUELS: ItemId[] = ["branches", "logs"];

/** Extractor: its hopper, how fast it drills with the power it gets, and the button to empty it. */
export function extractorPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const def = MACHINES.extractor;
  const n = Math.floor(m.stored);
  label(ui, "ALMACÉN INTERNO", 36, 250);
  ui.bar(36, 278, 596, 26, m.stored / def.capacity, n >= def.capacity ? C.amber : ITEMS.ferrite_ore.color);
  ui.text(`${n} / ${def.capacity}  ${ITEMS.ferrite_ore.name}`, 36, 326, { size: 20, bold: true });
  const rate = m.working ? Math.round(def.rate * 60 * coverage(net)) : 0;
  ui.text(`${rate} u/min`, 632, 326, { size: 18, align: "right", color: C.dim });
  powerBlock(c, m, net, 374);
  ui.button("op:take", n > 0 ? `RECOGER ×${n}` : "VACÍO", 36, 540, 596, 56, n > 0, C.ok);
}

/** Generator: fuel loaded, load and autonomy, and buttons to add fuel. */
export function generatorPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const def = MACHINES.generator;
  const loaded = FUELS.reduce((s, f) => s + (m.fuel[f] ?? 0), 0);
  label(ui, `COMBUSTIBLE · ${loaded} / ${def.capacity}`, 36, 250);
  FUELS.forEach((f, i) => {
    const y = 278 + i * 40;
    ui.itemIcon(f, 34, y - 4, 30);
    ui.text(ITEMS[f].short, 72, y + 11, { size: 18 });
    ui.bar(190, y + 5, 340, 12, (m.fuel[f] ?? 0) / def.capacity, ITEMS[f].color);
    ui.text(String(m.fuel[f] ?? 0), 632, y + 11, { size: 18, bold: true, align: "right" });
  });
  const totalMJ = m.burn + FUELS.reduce((s, f) => s + (m.fuel[f] ?? 0) * (ITEMS[f].fuelMJ ?? 0), 0);
  const kw = m.load * def.outputKW;
  rows(
    c,
    [
      ["Carga", `${Math.round(m.load * 100)} % · ${Math.round(kw)} / ${def.outputKW} kW`],
      ["Red", netLine(net)],
      ["Ardiendo", `${m.burn.toFixed(0)} MJ`],
      ["Autonomía", kw > 0 ? `${Math.round((totalMJ * 1000) / kw / 60)} min` : "—"],
    ],
    380,
  );
  FUELS.forEach((f, i) => {
    const have = c.inventory[f] ?? 0;
    const text = `CARGAR ${ITEMS[f].short.toUpperCase()} (${have})`;
    ui.button(`op:fuel:${f}`, text, 36 + i * 306, 540, 290, 56, have > 0 && loaded < def.capacity, ITEMS[f].color);
  });
}

/** Pole: what its network holds and how much of the power is in use. */
export function polePanel(c: HoloContext, net: NetworkStats) {
  label(c.ui, "RED ELÉCTRICA", 36, 250);
  c.ui.bar(36, 276, 596, 14, net.capacityKW > 0 ? net.usedKW / net.capacityKW : 0, C.ok);
  rows(
    c,
    [
      ["Generadores", `${net.generators}`],
      ["Máquinas", `${net.consumers}`],
      ["Postes", `${net.poles}`],
      ["Producción disponible", `${net.capacityKW} kW`],
      ["En uso", `${Math.round(net.usedKW)} kW`],
    ],
    326,
  );
}
