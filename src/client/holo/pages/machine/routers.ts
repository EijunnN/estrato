import { ITEMS, type ItemId } from "../../../../shared/data/items";
import { DEFAULT_FILTERS, type FilterRule, machinePorts, portSide } from "../../../../shared/data/ports";
import { t } from "../../../../shared/i18n/t";
import type { MachineState } from "../../../../shared/net/protocol";
import { C } from "../../HoloUI";
import { label } from "../chrome";
import type { HoloContext } from "../context";
import { onPort } from "./belts";
import { rows } from "./common";

const HOW = { splitter: "holoMachineMore.howSplitter", merger: "holoMachineMore.howMerger" } as const;
/** The rules every output offers besides one item, as the buttons read. */
const MODES: Array<[FilterRule, () => string]> = [
  ["any", () => t("holoMachineMore.modeAny")],
  ["overflow", () => t("holoMachineMore.modeOverflow")],
  ["none", () => t("holoMachineMore.modeClosed")],
];
/** Items an output can be set to: what rides belts (raw materials and parts). */
const PICKABLE = (Object.keys(ITEMS) as ItemId[]).filter(
  (id) => ITEMS[id].kind === "resource" || ITEMS[id].kind === "part",
);
/** The label of an output by the side it faces (the side text comes localized from portSide). */
const sideName = (side: string): string | undefined =>
  side === t("status.sideFront")
    ? t("holoMachineMore.sideStraight")
    : side === t("status.sideLeft")
      ? t("holoMachineMore.sideLeft")
      : side === t("status.sideRight")
        ? t("holoMachineMore.sideRight")
        : undefined;
const VIOLET = "#b894ff";

/** "EN EL …": the item(s) a belt piece is holding right now. */
function holding(c: HoloContext, m: MachineState, title: string) {
  const { ui } = c;
  label(ui, title, 36, 250);
  const held = (Object.keys(m.items) as ItemId[]).filter((id) => (m.items[id] ?? 0) > 0);
  for (const [i, id] of held.entries()) ui.itemIcon(id, 36 + i * 52, 266, 44);
  if (held.length === 1 && held[0]) ui.text(ITEMS[held[0]].name, 92, 296, { size: 19, bold: true });
  if (held.length === 0) ui.text(t("holoMachine.empty"), 36, 294, { size: 18, color: C.dim });
}

/** Splitter / merger, left column: what it holds, how many mouths have a belt, how it shares. */
export function routerPanel(c: HoloContext, m: MachineState) {
  if (m.type !== "splitter" && m.type !== "merger") return;
  holding(c, m, t(m.type === "splitter" ? "holoMachineMore.inSplitter" : "holoMachineMore.inMerger"));
  const ports = machinePorts(m);
  const belts = c.beltsOf(m.id);
  const laid = (kind: "in" | "out") =>
    ports.filter((p, i) => p.kind === kind && belts.some((b) => onPort(b, m.id, i))).length;
  const of = (kind: "in" | "out") => ports.filter((p) => p.kind === kind).length;
  const riding = belts.reduce((n, b) => n + b.items.length, 0);
  rows(
    c,
    [
      [t("holoMachineMore.rInBelt"), `${laid("in")} / ${of("in")}`],
      [t("holoMachineMore.rOutBelt"), `${laid("out")} / ${of("out")}`],
      [t("holoMachineMore.rTransit"), `${riding}`],
    ],
    344,
  );
  c.ui.wrap(t(HOW[m.type]), 36, 452, 596, 24, { size: 16, color: C.dim });
}

/**
 * Smart splitter, left column: what it holds and, per output (straight on, left, right), its rule: any item, the
 * overflow, closed, or one item picked with the arrows (starting from the one it holds).
 */
export function smartPanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  holding(c, m, t("holoMachineMore.inSmart"));
  label(ui, t("holoMachineMore.outRules"), 36, 336);
  const rules = m.filters ?? DEFAULT_FILTERS;
  const held = (Object.keys(m.items) as ItemId[]).find((id) => (m.items[id] ?? 0) > 0);
  rules.forEach((rule, i) => {
    const y = 352 + i * 74;
    const port = i + 1;
    const belt = c.beltsOf(m.id).some((b) => onPort(b, m.id, port)) ? "" : t("holoMachineMore.noBelt");
    const side = sideName(portSide(m, port)) ?? t("status.portOutN", { n: port });
    ui.text(`${side} · ${t("status.portOutN", { n: port })}${belt}`, 36, y + 14, {
      size: 14,
      bold: true,
      color: C.cyan,
    });
    MODES.forEach(([mode, text], k) => {
      const on = rule === mode;
      ui.button(`op:filter:${i}:${mode}`, text(), 36 + k * 142, y + 26, 136, 36, true, on ? C.ok : C.cyan);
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
    } else ui.text(t("holoMachineMore.item"), x + 85, y + 49, { size: 13, color: C.dim, align: "center" });
  });
  ui.wrap(t("holoMachineMore.smartNote"), 36, 588, 596, 20, { size: 14, color: C.dim });
}

/** Lift, left column: what it carries, which way it runs and the button to turn it (only with no belt on it). */
export function liftPanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  holding(c, m, t("holoMachineMore.inLift"));
  const belts = c.beltsOf(m.id).length;
  const ports = machinePorts(m);
  const inAt = portSide(
    m,
    ports.findIndex((p) => p.kind === "in"),
  );
  rows(
    c,
    [
      [t("holoMachineMore.rDirection"), t(m.reversed ? "holoMachineMore.dirDown" : "holoMachineMore.dirUp")],
      [
        t("holoMachineMore.rInAmber"),
        t(inAt === t("status.sideDown") ? "holoMachineMore.inBelow" : "holoMachineMore.inAbove"),
      ],
      [t("holoMachineMore.rJump"), t("holoMachineMore.jump")],
      [t("holoMachineMore.rTransit"), `${c.beltsOf(m.id).reduce((n, b) => n + b.items.length, 0)}`],
    ],
    344,
  );
  ui.button(
    "op:reverse",
    t(m.reversed ? "holoMachineMore.makeUp" : "holoMachineMore.makeDown"),
    36,
    476,
    300,
    46,
    belts === 0,
    VIOLET,
  );
  const note = t(belts > 0 ? "holoMachineMore.noteBelts" : "holoMachineMore.noteFree");
  ui.wrap(note, 36, 548, 596, 22, { size: 15, color: belts > 0 ? C.amber : C.dim });
}
