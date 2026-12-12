import { ITEMS, type ItemId, isItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import type { LogicCfg } from "../../shared/logic/fields";
import { defaultLogic, describe, LOGIC, unitOf } from "../../shared/logic/logic";
import type { MachineState } from "../../shared/net/protocol";
import { C, type HoloUI } from "../holo/HoloUI";
import { label } from "../holo/pages/chrome";
import type { HoloAction, HoloContext } from "../holo/pages/context";
import { frontierFace, signLines } from "./frontierFaces";

const cfgOf = (m: MachineState): LogicCfg => m.logic ?? defaultLogic(m.type);
const SENSOR =
  "Los interruptores y paneles LED del mismo canal reaccionan a esta señal. Sin almacén, tanque o batería a 12 m, lee las baterías de la red a la que lo cablees.";
const SWITCH =
  "Un cable a cada lado: al abrirse, lo que queda detrás se queda sin energía. Con canal, un sensor lo abre solo (por ejemplo, Batería < 30 %) y protege lo esencial.";
const SIGN = "Con canal de alarma, el panel pasa a rojo mientras la señal de ese canal esté activa.";

/** The status line of a v24 machine's page. */
export function frontierHeader(m: MachineState): [string, string] {
  const ch = m.logic?.ch ?? 0;
  if (m.type === "logic_sensor") {
    if (m.reading === undefined) return ["SIN NADA QUE LEER", C.bad];
    return m.signal ? [`SEÑAL ACTIVA · CANAL ${ch}`, C.ok] : [`VIGILANDO · CANAL ${ch}`, C.amber];
  }
  if (m.type === "power_switch") return m.open ? ["ABIERTO · SECTOR CORTADO", C.bad] : ["CERRADO · PASA ENERGÍA", C.ok];
  if (m.type === "sign_panel") return m.signal ? [`ALARMA · CANAL ${ch}`, C.bad] : ["MOSTRANDO", C.ok];
  const f = frontierFace(m);
  return [f?.status ?? "", f?.tone === "ok" ? C.ok : f?.tone === "warn" ? C.amber : C.bad];
}

/** One of a row of options: lit when it is the one in use. */
function choice(ui: HoloUI, id: string, text: string, x: number, y: number, w: number, on: boolean) {
  if (!on) return void ui.button(id, text, x, y, w, 34, true, C.cyan, 15);
  ui.fill(x, y, w, 34, "rgba(109,255,176,0.22)");
  ui.stroke(x, y, w, 34, C.ok, 2);
  ui.text(`● ${text}`, x + w / 2, y + 18, { size: 15, bold: true, align: "center" });
}

/** A titled value with − / + buttons at its sides (`steps`: what each button adds). */
function stepper(ui: HoloUI, key: string, title: string, value: string, y: number, steps: number[]) {
  ui.text(title, 36, y + 18, { size: 16, color: C.dim });
  const w = 54;
  let x = 632 - (steps.length + 1) * w - (steps.length > 2 ? 30 : 0);
  steps.forEach((step, i) => {
    if (i === steps.length / 2) {
      const vw = steps.length > 2 ? w + 30 : w;
      ui.text(value, x + vw / 2, y + 18, { size: 20, bold: true, align: "center", maxW: vw - 4 });
      x += vw;
    }
    ui.button(
      `lg:${key}:${step}`,
      step > 0 ? `+${step}` : String(step).replace("-", "−"),
      x,
      y,
      w - 6,
      34,
      true,
      C.cyan,
      16,
    );
    x += w;
  });
}

const channel = (ui: HoloUI, cfg: LogicCfg, title: string, zero: string, y: number) =>
  stepper(ui, "ch", title, cfg.ch === 0 ? zero : `CH ${cfg.ch} / ${LOGIC.CHANNELS}`, y, [-1, 1]);

function reads(c: HoloContext, m: MachineState): [MachineState | undefined, string] {
  const target = m.link === undefined ? undefined : c.machineById(m.link);
  if (target) {
    const meters = Math.hypot(target.x - m.x, target.z - m.z).toFixed(0);
    return [target, `Lee: ${MACHINES[target.type].name} #${target.id} a ${meters} m`];
  }
  const wired = c.cablesOf(m.id).length > 0;
  return [
    undefined,
    wired ? "Lee: las baterías de su red eléctrica" : "Nada cerca: acércalo a un almacén, tanque o batería",
  ];
}

/** Sensor, switch and LED sign, left column. */
export function logicPanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  const cfg = cfgOf(m);
  if (m.type === "logic_sensor") {
    const [target, line] = reads(c, m);
    label(ui, "CONDICIÓN", 36, 240);
    const item = cfg.item ? ITEMS[cfg.item].name : undefined;
    ui.text(describe(cfg, target, item), 36, 274, { size: 26, bold: true, maxW: 400 });
    const now = m.reading === undefined ? "—" : `${Math.round(m.reading)} ${unitOf(cfg, target)}`;
    ui.text(`AHORA ${now}`, 632, 274, { size: 20, bold: true, align: "right", color: m.signal ? C.ok : C.text });
    ui.text(line, 36, 304, { size: 15, color: target || m.reading !== undefined ? C.dim : C.amber });
    channel(ui, cfg, "Canal lógico en el que emite", "—", 326);
    ui.text("Se cumple cuando la lectura es", 36, 390, { size: 16, color: C.dim });
    (["<", ">", "="] as const).forEach((cmp, i) => {
      choice(ui, `lg:cmp:${["lt", "gt", "eq"][i]}`, cmp, 440 + i * 66, 372, 60, cfg.cmp === cmp);
    });
    stepper(ui, "val", "Umbral", `${cfg.value}${cfg.pct ? " %" : ""}`, 418, [-10, -1, 1, 10]);
    ui.text("Mide", 36, 482, { size: 16, color: C.dim });
    choice(ui, "lg:pct:1", "% DEL TOTAL", 310, 464, 158, cfg.pct);
    choice(ui, "lg:pct:0", "CANTIDAD", 474, 464, 158, !cfg.pct);
    if (target?.type === "storage") {
      ui.text("Objeto", 36, 528, { size: 16, color: C.dim });
      const held = (Object.keys(target.items) as ItemId[]).filter((k) => (target.items[k] ?? 0) > 0).slice(0, 4);
      const options: Array<ItemId | null> = [null, ...new Set([...(cfg.item ? [cfg.item] : []), ...held])].slice(0, 5);
      options.forEach((k, i) => {
        choice(
          ui,
          `lg:item:${k ?? "all"}`,
          k ? ITEMS[k].short.toUpperCase() : "TODO",
          110 + i * 105,
          510,
          99,
          cfg.item === k,
        );
      });
    }
    ui.wrap(SENSOR, 36, 580, 596, 22, { size: 15, color: C.dim });
    return;
  }
  if (m.type === "power_switch") {
    label(ui, "ACCIONAMIENTO", 36, 240);
    const manual = cfg.ch === 0;
    const text = manual ? (m.open ? "CERRAR A MANO" : "ABRIR A MANO") : `CONTROLADO POR EL CANAL ${cfg.ch}`;
    ui.button("lg:toggle", text, 36, 254, 596, 52, manual, m.open ? C.ok : C.amber);
    channel(ui, cfg, "Canal lógico que lo acciona", "MANUAL", 330);
    ui.text("Con la señal activa", 36, 394, { size: 16, color: C.dim });
    choice(ui, "lg:inv:0", "SE ABRE", 310, 376, 158, !cfg.invert);
    choice(ui, "lg:inv:1", "SE CIERRA", 474, 376, 158, cfg.invert);
    const state = manual ? "Sin canal: solo a mano" : `Señal del canal ${cfg.ch}: ${m.signal ? "ACTIVA" : "inactiva"}`;
    ui.text(state, 36, 446, { size: 18, bold: true, color: m.signal ? C.amber : C.text });
    const wires = c.cablesOf(m.id).length;
    if (wires < 2)
      ui.text(`Tiene ${wires} de 2 cables: necesita uno a cada lado`, 36, 478, { size: 16, color: C.amber });
    ui.wrap(SWITCH, 36, 520, 596, 22, { size: 15, color: C.dim });
    return;
  }
  label(ui, "VISTA DEL PANEL", 36, 240);
  const [big, note] = signLines(m);
  const color = m.signal ? "#ff4a36" : "#5dffa4";
  ui.fill(36, 254, 596, 112, m.signal ? "#2a0404" : "#020b07");
  ui.stroke(36, 254, 596, 112, color, 2);
  ui.text(big, 334, note ? 292 : 312, { size: note ? 34 : 42, bold: true, align: "center", color, maxW: 570 });
  if (note) ui.text(note, 334, 338, { size: 30, bold: true, align: "center", maxW: 570 });
  ui.button("lg:text", "ESCRIBIR TEXTO", 36, 382, 290, 46, true, C.cyan);
  ui.button(
    "lg:metric",
    cfg.metric ? "MÉTRICA EN VIVO: SÍ" : "MÉTRICA EN VIVO: NO",
    342,
    382,
    290,
    46,
    true,
    cfg.metric ? C.ok : C.cyan,
  );
  if (cfg.metric) ui.text(reads(c, m)[1], 36, 454, { size: 15, color: m.link === undefined ? C.amber : C.dim });
  channel(ui, cfg, "Canal de alarma", "SIN ALARMA", 476);
  ui.wrap(SIGN, 36, 546, 596, 22, { size: 15, color: C.dim });
}

/** A click on a logic control, as the message that changes that setting (undefined: not one of them). */
export function logicClick(id: string, m: MachineState | undefined): HoloAction | undefined {
  if (!m || !id.startsWith("lg:")) return undefined;
  const [, key, arg = ""] = id.split(":");
  const cfg = cfgOf(m);
  if (key === "toggle") return { t: "logic_toggle", id: m.id };
  if (key === "text") return { t: "signText", id: m.id, text: m.text ?? "" };
  const set = (part: Partial<LogicCfg>): HoloAction => ({ t: "logic_set", id: m.id, cfg: part });
  if (key === "ch") return set({ ch: cfg.ch + Number(arg) });
  if (key === "val") return set({ value: cfg.value + Number(arg) });
  if (key === "cmp") return set({ cmp: arg === "lt" ? "<" : arg === "gt" ? ">" : "=" });
  if (key === "pct") return set({ pct: arg === "1", value: arg === "1" ? Math.min(100, cfg.value) : cfg.value });
  if (key === "inv") return set({ invert: arg === "1" });
  if (key === "metric") return set({ metric: !cfg.metric });
  if (key === "item") return set({ item: isItemId(arg) ? arg : null });
  return undefined;
}
