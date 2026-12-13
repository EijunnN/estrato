import { diagnosis } from "../../../../shared/control/status";
import { ITEMS } from "../../../../shared/data/items";
import { MACHINES } from "../../../../shared/data/machines";
import { isGravity } from "../../../../shared/gravity/catalog";
import type { Inventory, MachineState } from "../../../../shared/net/protocol";
import { drawOf } from "../../../../shared/overclock/overclock";
import { isLab } from "../../../../shared/physics/catalog";
import { coverage, isGenerator, isPole, type NetworkStats } from "../../../../shared/rules/network";
import { cycleOf, missing } from "../../../../shared/rules/production";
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

/** Units in an inventory, all items together. */
export const units = (inv: Inventory) => Object.values(inv).reduce((n, v) => n + (v ?? 0), 0);

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export const netLine = (net: NetworkStats) =>
  [
    plural(net.generators, "generador", "generadores"),
    net.solars > 0 ? plural(net.solars, "panel", "paneles") : "",
    net.batteries > 0 ? plural(net.batteries, "batería", "baterías") : "",
    plural(net.consumers, "máquina", "máquinas"),
    plural(net.poles, "poste", "postes"),
  ]
    .filter(Boolean)
    .join(" · ");

const VERBS: Partial<Record<MachineState["type"], string>> = {
  smelter: "FUNDIENDO",
  assembler: "ENSAMBLANDO",
  manufacturer: "FABRICANDO",
  floodlight: "ILUMINANDO",
  radar_tower: "BARRIENDO · 240 m",
  pump: "BOMBEANDO",
};

/** Headline status of a consumer (extractor, smelter, assembler, pump): what it does or what stops it. */
function consumerStatus(m: MachineState, net: NetworkStats, wired: boolean): [string, string] {
  const verb = VERBS[m.type] ?? "EXTRAYENDO";
  if (m.working) return coverage(net) < 1 ? [`${verb} · POTENCIA BAJA`, C.amber] : [verb, C.ok];
  if (!m.powered) return [wired ? "RED SIN ENERGÍA" : "SIN CABLE", C.bad];
  if (m.type === "extractor") return ["ALMACÉN LLENO", C.amber];
  if (m.type === "pump") return ["DEPÓSITO LLENO · SIN SALIDA", C.amber];
  const c = cycleOf(m);
  const picks = m.type === "assembler" || m.type === "manufacturer";
  if (!c) return picks ? ["SIN RECETA · ELIGE UNA", C.amber] : ["SIN MENA · CÁRGALA", C.amber];
  const lack = missing(m, c);
  if (lack) return picks ? [`FALTA ${ITEMS[lack].short.toUpperCase()}`, C.amber] : ["SIN MENA · CÁRGALA", C.amber];
  return ["SALIDA LLENA · RECÓGELA", C.amber];
}

/** `flowing`: items ride its belts or water its pipes (what tells a splitter, merger or pipe support at work). */
function status(m: MachineState, net: NetworkStats, wired: boolean, flowing: boolean): [string, string] {
  if (isLab(m.type))
    return [
      (diagnosis(m) ?? (m.working ? "EN PROCESO" : "EN ESPERA")).toUpperCase(),
      m.tripped ? C.bad : m.working ? C.ok : C.amber,
    ];
  if (REFINING_TYPES.has(m.type)) return refiningHeader(m, net, wired);
  if (FRONTIER_TYPES.has(m.type)) return frontierHeader(m);
  if (isGravity(m.type)) return gravityHeader(m);
  if (isGenerator(m)) {
    if (m.working) return ["GENERANDO", C.ok];
    if (m.powered) return ["EN ESPERA · SIN CONSUMO", C.amber];
    return MACHINES[m.type].tank > 0 && m.water < 0.05
      ? ["SIN AGUA · TIENDE TUBERÍA", C.bad]
      : ["SIN COMBUSTIBLE", C.bad];
  }
  if (m.type === "pipe_support") return flowing ? ["PASANDO AGUA", C.ok] : ["SOPORTE DE TUBERÍA", C.ok];
  if (isPole(m)) {
    if (m.working) return ["LÍNEA CON ENERGÍA", C.ok];
    return m.powered ? ["LÍNEA EN ESPERA", C.amber] : ["LÍNEA SIN ENERGÍA", C.bad];
  }
  if (m.type === "support") return units(m.items) > 0 ? ["PASANDO OBJETOS", C.ok] : ["SOPORTE DE CINTA", C.ok];
  if (m.type === "splitter") return flowing ? ["REPARTIENDO", C.ok] : ["DIVISOR · EN ESPERA", C.ok];
  if (m.type === "merger") return flowing ? ["UNIENDO CINTAS", C.ok] : ["UNIFICADOR · EN ESPERA", C.ok];
  if (m.type === "smart_splitter") return flowing ? ["FILTRANDO", C.ok] : ["DIVISOR INTELIGENTE · EN ESPERA", C.ok];
  if (m.type === "lift") {
    const way = m.reversed ? "BAJANDO" : "SUBIENDO";
    return units(m.items) > 0 ? [`${way} OBJETOS`, C.ok] : [`ELEVADOR · ${m.reversed ? "BAJA" : "SUBE"}`, C.ok];
  }
  if (m.type === "storage")
    return units(m.items) >= MACHINES.storage.capacity ? ["ALMACÉN LLENO", C.amber] : ["ALMACÉN COMPARTIDO", C.ok];
  if (m.type === "drone_port") return droneHeader(m);
  if (m.type === "train_station") return stationHeader(m);
  if (m.type === "solar") return (m.flow ?? 0) > 0 ? ["SOLAR ACTIVO", C.ok] : ["NOCHE · SIN SOL", C.amber];
  if (m.type === "battery") {
    const flow = m.flow ?? 0;
    if (flow !== 0) return flow > 0 ? [`CARGANDO · +${flow} kW`, C.ok] : [`DESCARGANDO · ${flow} kW`, C.amber];
    return (m.charge ?? 0) >= MACHINES.battery.capacity
      ? ["LLENA", C.ok]
      : m.powered
        ? ["EN ESPERA", C.ok]
        : ["VACÍA", C.bad];
  }
  return consumerStatus(m, net, wired);
}

export function header(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const flowing =
    units(m.items) > 0 || c.beltsOf(m.id).some((b) => b.items.length > 0) || c.pipesOf(m.id).some((p) => p.flow > 0);
  const wired = c.cablesOf(m.id).length > 0;
  const [text, color] = m.standby
    ? ["EN ESPERA · PAUSADA", C.amber]
    : m.type === "nexus"
      ? nexusStatus(c.tech)
      : status(m, net, wired, flowing);
  ui.region(`codex:${MACHINES[m.type].item}`, 36, 104, 340, 28);
  ui.text(MACHINES[m.type].name.toUpperCase(), 36, 124, { size: 30, bold: true });
  ui.fill(36, 146, 8, 8, `hsl(${m.hue} 90% 60%)`);
  ui.text(`UNIDAD #${m.id}`, 52, 151, { size: 13, color: C.dim });
  ui.fill(32, 168, 600, 52, "rgba(79,224,255,0.06)");
  ui.fill(32, 168, 6, 52, color);
  ui.text(text, 56, 195, { size: 24, bold: true, color });
}

export function rows(c: HoloContext, list: Array<[string, string]>, y0: number) {
  list.forEach(([k, v], i) => {
    const y = y0 + i * 30;
    c.ui.text(k, 36, y, { size: 15, color: C.dim });
    c.ui.text(v, 632, y, { size: 16, bold: true, align: "right" });
    c.ui.fill(36, y + 14, 596, 1, C.faint);
  });
}

/** "RED ELÉCTRICA" block of a consumer: its network, or a hint to wire it. */
export function powerBlock(c: HoloContext, m: MachineState, net: NetworkStats, y: number) {
  const { ui } = c;
  label(ui, "RED ELÉCTRICA", 36, y);
  if (c.cablesOf(m.id).length === 0) {
    ui.text("Sin cable. Tiéndelo hasta un poste o un generador.", 36, y + 34, { size: 18, color: C.amber });
    return;
  }
  ui.text(netLine(net), 36, y + 30, { size: 17 });
  const kw = `${Math.round(net.usedKW)} / ${net.capacityKW} kW en uso · consume ${Math.round(drawOf(m))} kW`;
  ui.text(kw, 36, y + 58, { size: 16, color: C.dim });
}

/** Right column: this machine's cables (each can be removed) and the button to run a new one. */
export function cables(c: HoloContext, m: MachineState) {
  const { ui } = c;
  const list = c.cablesOf(m.id);
  const max = MACHINES[m.type].maxLinks;
  if (max === 0) return;
  label(ui, `CABLES · ${list.length} / ${max}`, 922, 432);
  const step = max > 4 ? 24 : 34; // a tower's six cables in tighter rows
  list.forEach((cb, i) => {
    const y = 448 + i * step;
    const other = c.machineById(cb.a === m.id ? cb.b : cb.a);
    const name = other ? `${MACHINES[other.type].name.split(" ")[0]} #${other.id}` : "—";
    const meters = other ? Math.hypot(other.x - m.x, other.z - m.z).toFixed(0) : "?";
    ui.text(`→ ${name} · ${meters} m`, 922, y + step / 2 + 3, { size: 15 });
    ui.button(`unwire:${cb.id}`, `QUITAR +${cb.cost}`, 1140, y + 2, 104, step - 6, true, C.amber);
  });
  const have = c.inventory.cable ?? 0;
  const free = list.length < max;
  const text = free ? `TENDER CABLE · ${have} rollos` : "SIN CONEXIONES LIBRES";
  ui.button("wire", text, 922, 596, 322, 44, free && have > 0, ITEMS.cable.color);
}
