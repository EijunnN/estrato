import { ITEMS, type ItemId } from "../../../shared/data/items";
import { MACHINES } from "../../../shared/data/machines";
import type { MachineState } from "../../../shared/net/protocol";
import type { NetworkStats } from "../../../shared/rules/network";
import { C } from "../HoloUI";
import { drawPreviewFrame, label } from "./chrome";
import type { HoloContext, Page } from "./context";

const FUELS: ItemId[] = ["branches", "logs"];

/** Máquina: live status of the machine the player opened with E, its power network and its cables. */
export const machinePage: Page = {
  draw(c) {
    const m = c.sel.machine === null ? undefined : c.machineById(c.sel.machine);
    if (!m) {
      c.ui.text("La máquina ya no existe.", 40, 160, { size: 22, color: C.amber });
      return;
    }
    const net = c.networkOf(m.id).stats;
    header(c, m, net);
    if (m.type === "extractor") extractor(c, m, net);
    else if (m.type === "generator") generator(c, m, net);
    else pole(c, net);
    drawPreviewFrame(c.ui, `#${m.id}`);
    c.ui.wrap(ITEMS[MACHINES[m.type].item].description, 922, 130, 320, 24, { size: 16 });
    c.ui.button("op:dismantle", "DESMONTAR", 922, 330, 322, 46, true, C.bad);
    c.ui.text("Devuelve el kit, lo que tenga dentro y sus cables.", 922, 392, { size: 13, color: C.dim });
    cables(c, m);
  },
  click(id, c) {
    const m = c.sel.machine;
    if (m === null) return null;
    if (id === "wire") return (c.inventory.cable ?? 0) > 0 ? { t: "wire", from: m } : null;
    if (id.startsWith("unwire:")) return { t: "unwire", cable: Number(id.slice(7)) };
    if (!id.startsWith("op:")) return null;
    const [, op, item] = id.split(":");
    if (op === "take" || op === "dismantle") return { t: "machine", id: m, op };
    if (op === "fuel" && (c.inventory[item as ItemId] ?? 0) > 0)
      return { t: "machine", id: m, op, item: item as ItemId };
    return null;
  },
};

/** Share of the network's demand its generators cover (1 = all). */
const coverage = (net: NetworkStats) => {
  const demand = net.consumers * MACHINES.extractor.drawKW;
  return demand > 0 ? Math.min(1, net.capacityKW / demand) : 1;
};

function status(m: MachineState, net: NetworkStats, wired: boolean): [string, string] {
  if (m.type === "generator") {
    if (m.working) return ["GENERANDO", C.ok];
    return m.powered ? ["EN ESPERA · SIN CONSUMO", C.amber] : ["SIN COMBUSTIBLE", C.bad];
  }
  if (m.type === "pole") {
    if (m.working) return ["LÍNEA CON ENERGÍA", C.ok];
    return m.powered ? ["LÍNEA EN ESPERA", C.amber] : ["LÍNEA SIN ENERGÍA", C.bad];
  }
  if (m.working) return coverage(net) < 1 ? ["EXTRAYENDO · POTENCIA BAJA", C.amber] : ["EXTRAYENDO", C.ok];
  if (!m.powered) return [wired ? "RED SIN ENERGÍA" : "SIN CABLE", C.bad];
  return ["ALMACÉN LLENO", C.amber];
}

function header(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const [text, color] = status(m, net, c.cablesOf(m.id).length > 0);
  ui.text(MACHINES[m.type].name.toUpperCase(), 36, 124, { size: 30, bold: true });
  ui.fill(36, 146, 8, 8, `hsl(${m.hue} 90% 60%)`);
  ui.text(`UNIDAD #${m.id}`, 52, 151, { size: 13, color: C.dim });
  ui.fill(32, 168, 600, 52, "rgba(79,224,255,0.06)");
  ui.fill(32, 168, 6, 52, color);
  ui.text(text, 56, 195, { size: 24, bold: true, color });
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const netLine = (net: NetworkStats) =>
  `${plural(net.generators, "generador", "generadores")} · ${plural(net.consumers, "máquina", "máquinas")} · ${plural(net.poles, "poste", "postes")}`;

function rows(c: HoloContext, list: Array<[string, string]>, y0: number) {
  list.forEach(([k, v], i) => {
    const y = y0 + i * 30;
    c.ui.text(k, 36, y, { size: 15, color: C.dim });
    c.ui.text(v, 632, y, { size: 16, bold: true, align: "right" });
    c.ui.fill(36, y + 14, 596, 1, C.faint);
  });
}

function extractor(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const def = MACHINES.extractor;
  const n = Math.floor(m.stored);
  label(ui, "ALMACÉN INTERNO", 36, 250);
  ui.bar(36, 278, 596, 26, m.stored / def.capacity, n >= def.capacity ? C.amber : ITEMS.ferrite_ore.color);
  ui.text(`${n} / ${def.capacity}  ${ITEMS.ferrite_ore.name}`, 36, 326, { size: 20, bold: true });
  const rate = m.working ? Math.round(def.rate * 60 * coverage(net)) : 0;
  ui.text(`${rate} u/min`, 632, 326, { size: 18, align: "right", color: C.dim });
  label(ui, "RED ELÉCTRICA", 36, 374);
  if (c.cablesOf(m.id).length === 0) {
    ui.text("Sin cable. Tiéndelo hasta un poste o un generador.", 36, 408, { size: 18, color: C.amber });
  } else {
    ui.text(netLine(net), 36, 404, { size: 17 });
    ui.text(`${Math.round(net.usedKW)} / ${net.capacityKW} kW en uso · consume ${def.drawKW} kW`, 36, 432, {
      size: 16,
      color: C.dim,
    });
  }
  ui.button("op:take", n > 0 ? `RECOGER ×${n}` : "VACÍO", 36, 540, 596, 56, n > 0, C.ok);
}

function generator(c: HoloContext, m: MachineState, net: NetworkStats) {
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
    const label = `CARGAR ${ITEMS[f].short.toUpperCase()} (${have})`;
    ui.button(`op:fuel:${f}`, label, 36 + i * 306, 540, 290, 56, have > 0 && loaded < def.capacity, ITEMS[f].color);
  });
}

function pole(c: HoloContext, net: NetworkStats) {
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

/** Right column: this machine's cables (each can be removed) and the button to run a new one. */
function cables(c: HoloContext, m: MachineState) {
  const { ui } = c;
  const list = c.cablesOf(m.id);
  const max = MACHINES[m.type].maxLinks;
  label(ui, `CABLES · ${list.length} / ${max}`, 922, 432);
  list.forEach((cb, i) => {
    const y = 448 + i * 34;
    const other = c.machineById(cb.a === m.id ? cb.b : cb.a);
    const name = other ? `${MACHINES[other.type].name.split(" ")[0]} #${other.id}` : "—";
    const meters = other ? Math.hypot(other.x - m.x, other.z - m.z).toFixed(0) : "?";
    ui.text(`→ ${name} · ${meters} m`, 922, y + 20, { size: 15 });
    ui.button(`unwire:${cb.id}`, `QUITAR +${cb.cost}`, 1140, y + 2, 104, 28, true, C.amber);
  });
  const have = c.inventory.cable ?? 0;
  const free = list.length < max;
  ui.button(
    "wire",
    free ? `TENDER CABLE · ${have} rollos` : "SIN CONEXIONES LIBRES",
    922,
    596,
    322,
    44,
    free && have > 0,
    ITEMS.cable.color,
  );
}
