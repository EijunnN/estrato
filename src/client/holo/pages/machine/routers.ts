import { ITEMS, type ItemId } from "../../../../shared/data/items";
import { DEFAULT_FILTERS, type FilterRule, machinePorts, portSide } from "../../../../shared/data/ports";
import type { MachineState } from "../../../../shared/net/protocol";
import { C } from "../../HoloUI";
import { label } from "../chrome";
import type { HoloContext } from "../context";
import { onPort } from "./belts";
import { rows } from "./common";

const HOW = {
  splitter:
    "Cada objeto que entra sale por la siguiente salida libre, por turnos (1 → 2 → 3). Las salidas sin cinta o atascadas se saltan: la línea nunca se para mientras quede una libre.",
  merger:
    "Toma un objeto de cada entrada por turnos (1 → 2 → 3) y los manda todos por la salida del frente, sin dar prioridad a ninguna cinta.",
} as const;
/** The rules every output offers besides one item, as the buttons read. */
const MODES: Array<[FilterRule, string]> = [
  ["any", "CUALQUIERA"],
  ["overflow", "EXCEDENTE"],
  ["none", "CERRADA"],
];
/** Items an output can be set to: what rides belts (raw materials and parts). */
const PICKABLE = (Object.keys(ITEMS) as ItemId[]).filter(
  (id) => ITEMS[id].kind === "resource" || ITEMS[id].kind === "part",
);
const SIDE_NAME: Record<string, string> = { frente: "RECTO", izquierda: "IZQUIERDA", derecha: "DERECHA" };
const VIOLET = "#b894ff";

/** "EN EL …": the item(s) a belt piece is holding right now. */
function holding(c: HoloContext, m: MachineState, title: string) {
  const { ui } = c;
  label(ui, title, 36, 250);
  const held = (Object.keys(m.items) as ItemId[]).filter((id) => (m.items[id] ?? 0) > 0);
  for (const [i, id] of held.entries()) ui.itemIcon(id, 36 + i * 52, 266, 44);
  if (held.length === 1 && held[0]) ui.text(ITEMS[held[0]].name, 92, 296, { size: 19, bold: true });
  if (held.length === 0) ui.text("Vacío", 36, 294, { size: 18, color: C.dim });
}

/** Splitter / merger, left column: what it holds, how many mouths have a belt, how it shares. */
export function routerPanel(c: HoloContext, m: MachineState) {
  if (m.type !== "splitter" && m.type !== "merger") return;
  holding(c, m, m.type === "splitter" ? "EN EL DIVISOR" : "EN EL UNIFICADOR");
  const ports = machinePorts(m);
  const belts = c.beltsOf(m.id);
  const laid = (kind: "in" | "out") =>
    ports.filter((p, i) => p.kind === kind && belts.some((b) => onPort(b, m.id, i))).length;
  const of = (kind: "in" | "out") => ports.filter((p) => p.kind === kind).length;
  const riding = belts.reduce((n, b) => n + b.items.length, 0);
  rows(
    c,
    [
      ["Entradas con cinta", `${laid("in")} / ${of("in")}`],
      ["Salidas con cinta", `${laid("out")} / ${of("out")}`],
      ["En tránsito por sus cintas", `${riding}`],
    ],
    344,
  );
  c.ui.wrap(HOW[m.type], 36, 452, 596, 24, { size: 16, color: C.dim });
}

/**
 * Smart splitter, left column: what it holds and, per output (straight on, left, right), its rule: any item, the
 * overflow, closed, or one item picked with the arrows (starting from the one it holds).
 */
export function smartPanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  holding(c, m, "EN EL DIVISOR INTELIGENTE");
  label(ui, "REGLA DE CADA SALIDA", 36, 336);
  const rules = m.filters ?? DEFAULT_FILTERS;
  const held = (Object.keys(m.items) as ItemId[]).find((id) => (m.items[id] ?? 0) > 0);
  rules.forEach((rule, i) => {
    const y = 352 + i * 74;
    const port = i + 1;
    const belt = c.beltsOf(m.id).some((b) => onPort(b, m.id, port)) ? "" : " · sin cinta";
    const side = SIDE_NAME[portSide(m, port)] ?? `SALIDA ${port}`;
    ui.text(`${side} · SALIDA ${port}${belt}`, 36, y + 14, { size: 14, bold: true, color: C.cyan });
    MODES.forEach(([mode, text], k) => {
      const on = rule === mode;
      ui.button(`op:filter:${i}:${mode}`, text, 36 + k * 142, y + 26, 136, 36, true, on ? C.ok : C.cyan);
      if (on) ui.fill(36 + k * 142, y + 26, 136, 36, "rgba(109,255,176,0.28)"); // the rule in force
    });
    const item = PICKABLE.includes(rule as ItemId) ? (rule as ItemId) : null;
    const at = item ? PICKABLE.indexOf(item) : -1;
    const pick = (step: number) => {
      if (at < 0) return held ?? (step > 0 ? PICKABLE[0] : PICKABLE.at(-1));
      return PICKABLE[(at + step + PICKABLE.length) % PICKABLE.length];
    };
    const x = 36 + 3 * 142;
    ui.button(`op:filter:${i}:${pick(-1)}`, "◀", x, y + 26, 30, 36);
    ui.button(`op:filter:${i}:${pick(1)}`, "▶", x + 140, y + 26, 30, 36);
    ui.stroke(x + 34, y + 26, 102, 36, item ? C.ok : C.faint, item ? 3 : 1);
    if (item) ui.fill(x + 34, y + 26, 102, 36, "rgba(109,255,176,0.18)");
    if (item) {
      ui.itemIcon(item, x + 38, y + 30, 28);
      ui.text(ITEMS[item].short, x + 70, y + 49, { size: 12, bold: true });
    } else ui.text("OBJETO", x + 85, y + 49, { size: 13, color: C.dim, align: "center" });
  });
  ui.wrap(
    "Cada objeto va antes a la salida de su mismo objeto; si no hay o está atascada, a una CUALQUIERA; y solo si ninguna puede, al EXCEDENTE.",
    36,
    588,
    596,
    20,
    { size: 14, color: C.dim },
  );
}

/** Lift, left column: what it carries, which way it runs and the button to turn it (only with no belt on it). */
export function liftPanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  holding(c, m, "EN EL ELEVADOR");
  const belts = c.beltsOf(m.id).length;
  const ports = machinePorts(m);
  const inAt = portSide(
    m,
    ports.findIndex((p) => p.kind === "in"),
  );
  rows(
    c,
    [
      ["Sentido", m.reversed ? "BAJA · arriba → abajo" : "SUBE · abajo → arriba"],
      ["Entrada (ámbar)", inAt === "abajo" ? "abajo, detrás" : "arriba, delante"],
      ["Salto entre bocas", "4 m · un piso"],
      ["En tránsito por sus cintas", `${c.beltsOf(m.id).reduce((n, b) => n + b.items.length, 0)}`],
    ],
    344,
  );
  ui.button("op:reverse", m.reversed ? "HACER QUE SUBA" : "HACER QUE BAJE", 36, 476, 300, 46, belts === 0, VIOLET);
  const note =
    belts > 0
      ? "Para invertirlo, quita antes sus cintas: se tendieron para el sentido actual."
      : "Sin cintas: puedes invertir su sentido. También se elige con F al colocarlo.";
  ui.wrap(note, 36, 548, 596, 22, { size: 15, color: belts > 0 ? C.amber : C.dim });
}
