import { ITEMS, type ItemId } from "../../../../shared/data/items";
import { MACHINES } from "../../../../shared/data/machines";
import type { MachineState } from "../../../../shared/net/protocol";
import { coverage, type NetworkStats } from "../../../../shared/rules/network";
import { C } from "../../HoloUI";
import { label } from "../chrome";
import type { HoloContext } from "../context";
import { netLine, powerBlock, rows } from "./common";

/** What generators burn (as on the server, cheapest first). */
const FUELS: ItemId[] = ["branches", "logs", "coal"];

/** Extractor: its hopper, how fast it drills with the power it gets, and the button to empty it. */
export function extractorPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const def = MACHINES.extractor;
  const n = Math.floor(m.stored);
  const ore = ITEMS[m.ore ?? "ferrite_ore"];
  label(ui, `ALMACÉN INTERNO · ${ore.name.toUpperCase()}`, 36, 250);
  ui.bar(36, 278, 596, 26, m.stored / def.capacity, n >= def.capacity ? C.amber : ore.color);
  ui.text(`${n} / ${def.capacity}  ${ore.name}`, 36, 326, { size: 20, bold: true });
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
    const y = 274 + i * 32;
    ui.itemIcon(f, 36, y - 3, 24);
    ui.text(ITEMS[f].short, 70, y + 10, { size: 16 });
    ui.text(`${ITEMS[f].fuelMJ} MJ`, 176, y + 10, { size: 13, color: C.dim });
    ui.bar(250, y + 4, 300, 10, (m.fuel[f] ?? 0) / def.capacity, ITEMS[f].color);
    ui.text(String(m.fuel[f] ?? 0), 632, y + 10, { size: 16, bold: true, align: "right" });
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
    392,
  );
  label(ui, "CARGAR DESDE TU INVENTARIO", 36, 520);
  const w = (596 - 2 * 12) / FUELS.length;
  FUELS.forEach((f, i) => {
    const have = c.inventory[f] ?? 0;
    const text = `${ITEMS[f].short.toUpperCase()} · ${have}`;
    ui.button(`op:fuel:${f}`, text, 36 + i * (w + 12), 536, w, 52, have > 0 && loaded < def.capacity, ITEMS[f].color);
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
