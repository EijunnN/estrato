import { diagnosis } from "../../../../shared/control/status";
import { ITEMS } from "../../../../shared/data/items";
import { MACHINES } from "../../../../shared/data/machines";
import { isGravity } from "../../../../shared/gravity/catalog";
import { t } from "../../../../shared/i18n/t";
import type { Inventory, MachineState } from "../../../../shared/net/protocol";
import { drawOf } from "../../../../shared/overclock/overclock";
import { isLab } from "../../../../shared/physics/catalog";
import { coverage, isGenerator, isPole, type NetworkStats } from "../../../../shared/rules/network";
import { cycleOf, missing } from "../../../../shared/rules/production";
import { isStore } from "../../../../shared/storage/types";
import { droneHeader } from "../../../drones/dronePanel";
import { FRONTIER_TYPES } from "../../../frontier/frontierFaces";
import { frontierHeader } from "../../../frontier/logicPanel";
import { gravityHeader } from "../../../gravity/ui/gravityFaces";
import { refiningHeader } from "../../../refining/fluidPanels";
import { REFINING_TYPES } from "../../../refining/refiningFaces";
import { stationHeader } from "../../../trains/ui/stationPanel";
import { C } from "../../HoloUI";
import { nexusStatus } from "../../tech/nexusPanel";
import { label } from "../chrome";
import type { HoloContext } from "../context";
import { gridColor, gridWarning } from "../tools/gridRows";

/** Units in an inventory, all items together. */
export const units = (inv: Inventory) => Object.values(inv).reduce((n, v) => n + (v ?? 0), 0);

export const netLine = (net: NetworkStats) =>
  [
    t("holoMachine.genCount", { n: net.generators }),
    net.solars > 0 ? t("holoMachine.solarCount", { n: net.solars }) : "",
    net.batteries > 0 ? t("holoMachine.batCount", { n: net.batteries }) : "",
    t("holoMachine.machCount", { n: net.consumers }),
    t("holoMachine.poleCount", { n: net.poles }),
  ]
    .filter(Boolean)
    .join(" · ");

const VERBS: Partial<Record<MachineState["type"], () => string>> = {
  smelter: () => t("holoMachine.vSmelt"),
  assembler: () => t("holoMachine.vAssemble"),
  manufacturer: () => t("holoMachine.vMake"),
  floodlight: () => t("holoMachine.vLight"),
  radar_tower: () => t("holoMachine.vScan"),
  pump2: () => t("holoMachine.vPump"),
  pump3: () => t("holoMachine.vPump"),
  pump4: () => t("holoMachine.vPump"),
  pump: () => t("holoMachine.vPump"),
};

/** Headline status of a consumer (extractor, smelter, assembler, pump): what it does or what stops it. */
function consumerStatus(m: MachineState, net: NetworkStats, wired: boolean): [string, string] {
  const verb = (VERBS[m.type] ?? (() => t("holoMachine.vDrill")))();
  if (m.working) return coverage(net) < 1 ? [t("holoMachine.lowPower", { verb }), C.amber] : [verb, C.ok];
  if (!m.powered) return [t(wired ? "holoMachine.gridDown" : "holoMachine.noCable"), C.bad];
  if (m.type === "extractor") return [t("holoMachine.storeFull"), C.amber];
  if (m.type.startsWith("pump")) return [t("holoMachine.tankFull"), C.amber];
  const c = cycleOf(m);
  const picks = m.type === "assembler" || m.type === "manufacturer";
  if (!c) return [t(picks ? "holoMachine.pickRecipe" : "holoMachine.noOre"), C.amber];
  const lack = missing(m, c);
  if (lack)
    return [picks ? t("holoMachine.need", { item: ITEMS[lack].short.toUpperCase() }) : t("holoMachine.noOre"), C.amber];
  return [t("holoMachine.outFull"), C.amber];
}

/** `flowing`: items ride its belts or water its pipes (what tells a splitter, merger or pipe support at work). */
function status(m: MachineState, net: NetworkStats, wired: boolean, flowing: boolean): [string, string] {
  if (m.working && (isGenerator(m) || isPole(m) || m.type === "hydro" || m.type === "solar")) {
    const warning = gridWarning(net);
    if (warning) return warning;
  }
  if (isLab(m.type))
    return [
      (diagnosis(m) ?? t(m.working ? "holoMachine.running" : "holoMachine.standby")).toUpperCase(),
      m.tripped ? C.bad : m.working ? C.ok : C.amber,
    ];
  if (REFINING_TYPES.has(m.type)) return refiningHeader(m, net, wired);
  if (FRONTIER_TYPES.has(m.type)) return frontierHeader(m);
  if (isGravity(m.type)) return gravityHeader(m);
  if (isGenerator(m)) {
    if (m.working) return [t("holoMachine.generating"), C.ok];
    if (m.powered) return [t("holoMachine.genIdle"), C.amber];
    return MACHINES[m.type].tank > 0 && m.water < 0.05
      ? [t("holoMachine.noWaterPipe"), C.bad]
      : [t("status.noFuel").toUpperCase(), C.bad];
  }
  if (m.type === "pipe_support") return [t(flowing ? "holoMachine.pipeFlowing" : "holoMachine.pipeSupport"), C.ok];
  if (isPole(m)) {
    if (m.working) return [t("holoMachine.linePowered"), C.ok];
    return m.powered ? [t("holoMachine.lineStandby"), C.amber] : [t("holoMachine.lineDead"), C.bad];
  }
  if (m.type === "support")
    return [t(units(m.items) > 0 ? "holoMachine.beltFlowing" : "holoMachine.beltSupport"), C.ok];
  if (m.type === "splitter") return [t(flowing ? "holoMachine.splitting" : "holoMachine.splitterIdle"), C.ok];
  if (m.type === "merger") return [t(flowing ? "holoMachine.merging" : "holoMachine.mergerIdle"), C.ok];
  if (m.type === "smart_splitter") return [t(flowing ? "holoMachine.filtering" : "holoMachine.smartIdle"), C.ok];
  if (m.type === "lift") {
    const busy = units(m.items) > 0;
    const key = m.reversed
      ? busy
        ? "holoMachine.liftDownBusy"
        : "holoMachine.liftDownIdle"
      : busy
        ? "holoMachine.liftUpBusy"
        : "holoMachine.liftUpIdle";
    return [t(key), C.ok];
  }
  if (isStore(m.type))
    return units(m.items) >= MACHINES[m.type].capacity
      ? [t("holoMachine.storeFull"), C.amber]
      : [t("holoMachine.sharedStore"), C.ok];
  if (m.type === "drone_port") return droneHeader(m);
  if (m.type === "train_station") return stationHeader(m);
  if (m.type === "hydro") return m.working ? [t("holoMachine.generating"), C.ok] : [t("holoMachine.genIdle"), C.amber];
  if (m.type === "solar")
    return (m.flow ?? 0) > 0 ? [t("holoMachine.solarOn"), C.ok] : [t("holoMachine.solarNight"), C.amber];
  if (m.type === "battery") {
    const flow = m.flow ?? 0;
    if (flow !== 0)
      return flow > 0
        ? [t("holoMachine.charging", { kw: flow }), C.ok]
        : [t("holoMachine.discharging", { kw: flow }), C.amber];
    return (m.charge ?? 0) >= MACHINES.battery.capacity
      ? [t("holoMachine.batFull"), C.ok]
      : m.powered
        ? [t("holoMachine.standby"), C.ok]
        : [t("holoMachine.batEmpty"), C.bad];
  }
  return consumerStatus(m, net, wired);
}

export function header(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const flowing =
    units(m.items) > 0 || c.beltsOf(m.id).some((b) => b.items.length > 0) || c.pipesOf(m.id).some((p) => p.flow > 0);
  const wired = c.cablesOf(m.id).length > 0;
  const [text, color] = m.standby
    ? [t("holoMachine.standbyPaused"), C.amber]
    : m.type === "nexus"
      ? nexusStatus(c.tech)
      : status(m, net, wired, flowing);
  ui.region(`codex:${MACHINES[m.type].item}`, 36, 104, isStore(m.type) ? 580 : 340, 28);
  ui.text(MACHINES[m.type].name.toUpperCase(), 36, 124, { size: 30, bold: true, maxW: 580 });
  ui.fill(36, 146, 8, 8, `hsl(${m.hue} 90% 60%)`);
  ui.text(t("holoMachine.unitId", { id: m.id }), 52, 151, { size: 13, color: C.dim });
  ui.fill(32, 168, 600, 52, "rgba(79,224,255,0.06)");
  ui.fill(32, 168, 6, 52, color);
  ui.text(text, 56, 195, { size: 24, bold: true, color });
}

export function rows(c: HoloContext, list: Array<[string, string, string?]>, y0: number) {
  list.forEach(([k, v, color], i) => {
    const y = y0 + i * 30;
    c.ui.text(k, 36, y, { size: 15, color: C.dim });
    c.ui.text(v, 632, y, { size: 16, bold: true, align: "right", color: color ?? C.text });
    c.ui.fill(36, y + 14, 596, 1, C.faint);
  });
}

/** "RED ELÉCTRICA" block of a consumer: its network, or a hint to wire it. */
export function powerBlock(c: HoloContext, m: MachineState, net: NetworkStats, y: number) {
  const { ui } = c;
  label(ui, t("status.gridName").toUpperCase(), 36, y);
  if (c.cablesOf(m.id).length === 0) {
    ui.text(t("holoMachine.noCableHint"), 36, y + 34, { size: 18, color: C.amber });
    return;
  }
  ui.text(netLine(net), 36, y + 30, { size: 17 });
  const kw = t("holoMachine.powerUse", {
    used: Math.round(net.demandKW),
    cap: Math.round(net.capacityKW),
    draw: Math.round(drawOf(m)),
  });
  ui.text(kw, 36, y + 58, { size: 16, color: gridColor(net) });
}

/** Right column: this machine's cables (each can be removed) and the button to run a new one. */
export function cables(c: HoloContext, m: MachineState) {
  const { ui } = c;
  const list = c.cablesOf(m.id);
  const max = MACHINES[m.type].maxLinks;
  if (max === 0) return;
  label(ui, t("holoMachine.cablesLabel", { n: list.length, max }), 922, 432);
  const step = max > 4 ? 24 : 34; // a tower's six cables in tighter rows
  list.forEach((cb, i) => {
    const y = 448 + i * step;
    const other = c.machineById(cb.a === m.id ? cb.b : cb.a);
    const name = other ? `${MACHINES[other.type].name.split(" ")[0]} #${other.id}` : "—";
    const meters = other ? Math.hypot(other.x - m.x, other.z - m.z).toFixed(0) : "?";
    ui.text(`→ ${name} · ${meters} m`, 922, y + step / 2 + 3, { size: 15 });
    ui.button(`unwire:${cb.id}`, t("holoMachine.remove", { n: cb.cost }), 1140, y + 2, 104, step - 6, true, C.amber);
  });
  const have = c.inventory.cable ?? 0;
  const free = list.length < max;
  const text = free ? t("holoMachine.layCable", { n: have }) : t("holoMachine.noLinks");
  ui.button("wire", text, 922, 596, 322, 44, free && have > 0, ITEMS.cable.color);
}
