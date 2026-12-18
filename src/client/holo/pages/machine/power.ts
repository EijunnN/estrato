import { POWER } from "../../../../shared/data/constants";
import { ITEMS } from "../../../../shared/data/items";
import { MACHINES } from "../../../../shared/data/machines";
import { t } from "../../../../shared/i18n/t";
import type { MachineState } from "../../../../shared/net/protocol";
import { speedMult } from "../../../../shared/overclock/overclock";
import { fuelsFor } from "../../../../shared/refining/machines";
import { coverage, type NetworkStats } from "../../../../shared/rules/network";
import { duration } from "../../../machines/machineStatus";
import { C } from "../../HoloUI";
import { label } from "../chrome";
import type { HoloContext } from "../context";
import { rateLine } from "../tools/machineControls";
import { batchTag, batchTake } from "../tools/transferBatch";
import { netLine, powerBlock, rows } from "./common";

/** Fuel loaded, in units, and the energy left (MJ) counting what is burning (what it burns: shared fuelsFor). */
export const fuelUnits = (m: MachineState) => fuelsFor(m.type).reduce((s, f) => s + (m.fuel[f] ?? 0), 0);
export const fuelMJ = (m: MachineState) =>
  m.burn + fuelsFor(m.type).reduce((s, f) => s + (m.fuel[f] ?? 0) * (ITEMS[f].fuelMJ ?? 0), 0);

/** One row per fuel from `y`: icon, name, energy, how full. */
export function fuelRows(c: HoloContext, m: MachineState, capacity: number, y0: number) {
  const { ui } = c;
  fuelsFor(m.type).forEach((f, i) => {
    const y = y0 + i * 32;
    ui.itemIcon(f, 36, y - 3, 24);
    ui.text(ITEMS[f].short, 70, y + 10, { size: 16 });
    ui.text(`${ITEMS[f].fuelMJ} MJ`, 176, y + 10, { size: 13, color: C.dim });
    ui.bar(250, y + 4, 300, 10, (m.fuel[f] ?? 0) / capacity, ITEMS[f].color);
    ui.text(String(m.fuel[f] ?? 0), 632, y + 10, { size: 16, bold: true, align: "right" });
  });
}

/** "Cargar desde tu inventario": a button per fuel. */
export function fuelButtons(c: HoloContext, m: MachineState, capacity: number) {
  const { ui } = c;
  label(ui, t("holoMachineMore.loadFrom"), 36, 520);
  const fuels = fuelsFor(m.type);
  const w = (596 - (fuels.length - 1) * 12) / fuels.length;
  const room = fuelUnits(m) < capacity;
  fuels.forEach((f, i) => {
    const have = c.inventory[f] ?? 0;
    const tag = batchTag("fuel", m, f, c.inventory);
    const text = `${ITEMS[f].short.toUpperCase()}${tag && ` ${tag}`} · ${have}`;
    ui.button(`op:fuel:${f}`, text, 36 + i * (w + 12), 536, w, 52, have > 0 && room, ITEMS[f].color);
  });
}

/** Extractor: its hopper, how fast it drills with the power it gets, and the button to empty it. */
export function extractorPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const def = MACHINES.extractor;
  const n = Math.floor(m.stored);
  const ore = ITEMS[m.ore ?? "ferrite_ore"];
  label(ui, t("holoMachineMore.intStore", { ore: ore.name.toUpperCase() }), 36, 250);
  ui.bar(36, 278, 596, 26, m.stored / def.capacity, n >= def.capacity ? C.amber : ore.color);
  ui.text(`${n} / ${def.capacity}  ${ore.name}`, 36, 326, { size: 20, bold: true });
  const rate = m.working ? Math.round(def.rate * 60 * coverage(net) * speedMult(m)) : 0;
  ui.text(t("holoMachineMore.perMin", { rate }), 632, 326, { size: 18, align: "right", color: C.dim });
  ui.text(rateLine(m, net) ?? "", 36, 350, { size: 15, color: C.dim });
  powerBlock(c, m, net, 374);
  ui.button(
    "op:take",
    n > 0 ? t("holoMachine.take", { n: batchTake(n) }) : t("holoMachineMore.emptyM"),
    36,
    540,
    596,
    56,
    n > 0,
    C.ok,
  );
}

/** Generator: fuel loaded, load and autonomy, and buttons to add fuel. */
export function generatorPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const def = MACHINES.generator;
  label(ui, t("holoMachineMore.fuelLabel", { n: fuelUnits(m), cap: def.capacity }), 36, 250);
  fuelRows(c, m, def.capacity, 274);
  const totalMJ = fuelMJ(m);
  const kw = m.load * def.outputKW;
  rows(
    c,
    [
      [t("holoMachineMore.rLoad"), `${Math.round(m.load * 100)} % · ${Math.round(kw)} / ${def.outputKW} kW`],
      [t("holoMachineMore.rGrid"), netLine(net)],
      [t("holoMachineMore.rBurning"), `${m.burn.toFixed(0)} MJ`],
      [t("holoMachineMore.rRuntime"), kw > 0 ? duration((totalMJ * 1000) / kw) : "—"],
    ],
    392,
  );
  fuelButtons(c, m, def.capacity);
}

/** Pole: what its network holds and how much of the power is in use. */
export function polePanel(c: HoloContext, net: NetworkStats) {
  label(c.ui, t("status.gridName").toUpperCase(), 36, 250);
  c.ui.bar(36, 276, 596, 14, net.capacityKW > 0 ? net.usedKW / net.capacityKW : 0, C.ok);
  rows(
    c,
    [
      [t("holoMachineMore.rGenerators"), `${net.generators}`],
      [t("holoMachineMore.rMachines"), `${net.consumers}`],
      [t("holoMachineMore.rPoles"), `${net.poles}`],
      [t("holoMachineMore.rSolarBat"), `${net.solars} · ${net.batteries}`],
      [t("holoMachineMore.rAvailable"), `${Math.round(net.capacityKW)} kW`],
      [t("holoMachineMore.rInUse"), `${Math.round(net.usedKW)} kW`],
      [t("holoMachineMore.rStored"), net.storeMJ > 0 ? `${net.storedMJ.toFixed(1)} / ${net.storeMJ} MJ` : "—"],
    ],
    326,
  );
}

const pct = (share: number) => `${Math.round(Math.max(0, Math.min(1, share)) * 100)} %`;

/** Available renewable power and actual grid draw. */
export function renewablePanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const hydro = m.type === "hydro";
  const def = MACHINES[m.type];
  const kw = m.flow ?? 0;
  label(ui, t(hydro ? "holoMachineMore.hydroOut" : "holoMachineMore.solarOut"), 36, 250);
  ui.bar(36, 276, 596, 22, kw / def.outputKW, kw > 0 ? ITEMS[def.item].color : C.amber);
  ui.text(`${kw} / ${def.outputKW} kW`, 36, 330, { size: 26, bold: true });
  const share = pct(kw / def.outputKW);
  const sun = kw > 0 ? t("holoMachineMore.sunAt", { pct: share }) : t("holoMachineMore.night");
  ui.text(hydro ? share : sun, 632, 330, { size: 18, align: "right", color: C.dim });
  rows(
    c,
    [
      [t("holoMachineMore.rInUse"), `${Math.round(m.load * def.outputKW)} kW`],
      [t("holoMachineMore.rGrid"), netLine(net)],
      [
        t("holoMachineMore.gridBats"),
        net.storeMJ > 0
          ? `${pct(net.storedMJ / net.storeMJ)} · ${net.storedMJ.toFixed(1)} MJ`
          : t("holoMachineMore.none"),
      ],
    ],
    380,
  );
  ui.wrap(hydro ? ITEMS.hydro.description : t("holoMachineMore.solarNote"), 36, 492, 596, 22, {
    size: 15,
    color: C.dim,
  });
}

/** Battery: its charge, what goes in or out now and for how long, and the network it backs up. */
export function batteryPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const def = MACHINES.battery;
  const charge = m.charge ?? 0;
  const flow = m.flow ?? 0;
  label(ui, t("holoMachineMore.charge"), 36, 250);
  ui.bar(36, 276, 596, 22, charge / def.capacity, ITEMS.battery.color);
  ui.text(`${pct(charge / def.capacity)} · ${charge.toFixed(1)} / ${def.capacity} MJ`, 36, 330, {
    size: 24,
    bold: true,
  });
  const rate = flow > 0 ? `+${flow} kW` : `${flow} kW`;
  ui.text(rate, 632, 330, {
    size: 22,
    bold: true,
    align: "right",
    color: flow > 0 ? C.ok : flow < 0 ? C.amber : C.dim,
  });
  const time =
    flow > 0
      ? t("holoMachineMore.fullIn", { n: Math.ceil(((def.capacity - charge) * 1000) / flow / 60) })
      : flow < 0
        ? t("holoMachineMore.lasts", { n: Math.ceil((charge * 1000) / -flow / 60) })
        : "—";
  rows(
    c,
    [
      [
        t("holoMachineMore.rRate"),
        t(
          flow > 0
            ? "holoMachineMore.rateCharging"
            : flow < 0
              ? "holoMachineMore.rateHolding"
              : "holoMachineMore.rateIdle",
        ),
      ],
      [t("holoMachineMore.rTime"), time],
      [t("holoMachineMore.rLimits"), t("holoMachineMore.limits", { c: POWER.CHARGE_KW, d: POWER.DISCHARGE_KW })],
      [t("holoMachineMore.rGrid"), netLine(net)],
    ],
    380,
  );
}
