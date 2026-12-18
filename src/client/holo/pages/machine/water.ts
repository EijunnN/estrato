import { ITEMS } from "../../../../shared/data/items";
import { MACHINES } from "../../../../shared/data/machines";
import { t } from "../../../../shared/i18n/t";
import type { MachineState } from "../../../../shared/net/protocol";
import { speedMult } from "../../../../shared/overclock/overclock";
import { coverage, type NetworkStats } from "../../../../shared/rules/network";
import { duration } from "../../../machines/machineStatus";
import { C } from "../../HoloUI";
import { label } from "../chrome";
import type { HoloContext } from "../context";
import { netLine, powerBlock, rows } from "./common";
import { fuelButtons, fuelMJ, fuelRows, fuelUnits } from "./power";

const WATER = ITEMS.pump.color;
/** Water running through a machine's pipes now (L/s): what the network shows on each of them. */
const flowOf = (c: HoloContext, m: MachineState) => Math.max(0, ...c.pipesOf(m.id).map((p) => p.flow));

/** Pump: its water buffer, how fast it pumps with the power it gets, what it sends, and its network. */
export function pumpPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const def = MACHINES.pump;
  label(ui, t("holoMachineMore.tankLabel", { n: Math.floor(m.water), cap: def.capacity }), 36, 250);
  ui.bar(36, 278, 596, 26, m.water / def.capacity, m.water >= def.capacity - 0.5 ? C.amber : WATER);
  ui.text(t("holoMachineMore.waterReady", { n: m.water.toFixed(1) }), 36, 326, { size: 20, bold: true });
  const rate = m.working ? Math.round(def.rate * 60 * coverage(net) * speedMult(m)) : 0;
  ui.text(`${rate} L/min`, 632, 326, { size: 18, align: "right", color: C.dim });
  powerBlock(c, m, net, 374);
  rows(
    c,
    [
      [t("holoMachineMore.pumpFull"), `${def.rate * 60 * speedMult(m)} L/min`],
      [t("holoMachineMore.sending"), `${Math.round(flowOf(c, m) * 60)} L/min`],
    ],
    480,
  );
}

/** Turbine: fuel and water in its boiler, load and autonomy, and buttons to add fuel. */
export function turbinePanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const def = MACHINES[m.type];
  label(ui, t("holoMachineMore.fuelLabel", { n: fuelUnits(m), cap: def.capacity }), 36, 250);
  fuelRows(c, m, def.capacity, 274);
  label(ui, t("holoMachineMore.waterLabel", { w: m.water.toFixed(1), tank: def.tank }), 36, 370);
  ui.bar(36, 382, 596, 14, m.water / def.tank, m.water < 1 ? C.bad : WATER);
  const kw = m.load * def.outputKW;
  const water = m.load * def.rate;
  const deficit = water - flowOf(c, m);
  const left = Math.min(
    kw > 0 ? (fuelMJ(m) * 1000 * def.fuelEfficiency) / kw : Infinity,
    deficit > 0.01 ? m.water / deficit : Infinity,
  );
  rows(
    c,
    [
      [t("holoMachineMore.rLoad"), `${Math.round(m.load * 100)} % · ${Math.round(kw)} / ${def.outputKW} kW`],
      [
        t("holoMachineMore.rWater"),
        t("holoMachineMore.waterUse", { a: Math.round(water * 60), b: Math.round(flowOf(c, m) * 60) }),
      ],
      [t("holoMachineMore.rGrid"), netLine(net)],
    ],
    428,
  );
  if (Number.isFinite(left))
    ui.text(t("plantUi.endurance", { time: duration(left) }), 632, 400, {
      size: 13,
      align: "right",
      color: C.dim,
    });
  fuelButtons(c, m, def.capacity);
}

/** Pipe support: where its pipes go and the water through them, each can be taken up. */
export function pipeSupportPanel(c: HoloContext, m: MachineState) {
  label(c.ui, t("holoMachine.pipeSupport"), 36, 250);
  c.ui.wrap(t("holoMachineMore.pipeNote"), 36, 280, 596, 24, { size: 17 });
  pipeBlock(c, m, 36, 360, 596);
}

/**
 * A machine's pipes from (x, y) in a column `w` wide: where each goes, its
 * length and flow, a button to take it up, and one to lay a new one if a link is free.
 */
export function pipeBlock(c: HoloContext, m: MachineState, x: number, y: number, w: number) {
  const { ui } = c;
  const list = c.pipesOf(m.id);
  const max = MACHINES[m.type].pipeLinks;
  label(ui, t("holoMachineMore.pipeCount", { n: list.length, max }), x, y);
  list.forEach((p, i) => {
    const row = y + 16 + i * 34;
    const other = c.machineById(p.a === m.id ? p.b : p.a);
    const name = other ? `${MACHINES[other.type].name.split(" ")[0]} #${other.id}` : "—";
    const flow = p.flow > 0 ? ` · ${Math.round(p.flow * 60)} L/min` : "";
    ui.text(`→ ${name} · ${p.length.toFixed(0)} m${flow}`, x, row + 20, {
      size: 15,
      color: p.flow > 0 ? WATER : C.text,
    });
    ui.button(`unpipe:${p.id}`, t("holoMachine.remove", { n: p.cost }), x + w - 112, row + 2, 112, 28, true, C.amber);
  });
  if (list.length >= max) return;
  const have = c.inventory.pipe ?? 0;
  const text = have > 0 ? t("holoMachineMore.layPipe", { n: have }) : t("holoMachineMore.noPipes");
  ui.button("pipe", text, x, y + 22 + list.length * 34, Math.min(w, 300), 36, have > 0, ITEMS.pipe.color);
}
