import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { drawOf, levelOf, OVERCLOCK, overclockTag } from "../../shared/overclock/overclock";
import { ratePerMin, rateText } from "../../shared/overclock/rates";
import { coverage, type NetworkStats } from "../../shared/rules/network";
import { C, type HoloUI } from "../holo/HoloUI";
import { label } from "../holo/pages/chrome";
import type { HoloContext } from "../holo/pages/context";

export const VIOLET = "#b77cff";
export const GOLD = "#ffcf5a";
const X = 922;
const R = 1244;

/**
 * OVERCLOCK block of a machine's page (right column): its two core slots, its speed (100 / 150 / 200 %) and what it
 * makes and draws right now, and INSERTAR / RETIRAR NÚCLEO (the server checks reach and room: OverclockSystem).
 */
export function overclockPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const level = levelOf(m);
  const have = c.inventory.overclock_core ?? 0;
  label(ui, t("plantMore.ocTitle"), X, 124);
  ui.text(t("plantMore.ocCarry", { n: have }), R, 124, { size: 13, color: have ? VIOLET : C.dim, align: "right" });
  for (let i = 0; i < OVERCLOCK.SLOTS; i++) {
    const x = X + i * 74;
    if (i < level) {
      ui.fill(x, 146, 66, 66, "rgba(183,124,255,0.2)");
      ui.stroke(x, 146, 66, 66, GOLD, 2);
      ui.itemIcon("overclock_core", x + 13, 159, 40);
    } else {
      ui.stroke(x, 146, 66, 66, "rgba(183,124,255,0.35)", 1);
      ui.text(t("plantMore.ocEmpty"), x + 33, 180, { size: 11, bold: true, color: C.dim, align: "center" });
    }
  }
  const tag = overclockTag(m) ?? "100 %";
  ui.fill(X + 152, 146, R - X - 152, 66, level ? "rgba(183,124,255,0.18)" : "rgba(79,224,255,0.05)");
  ui.stroke(X + 152, 146, R - X - 152, 66, level ? GOLD : C.faint, level ? 2 : 1);
  ui.text(tag, (X + 152 + R) / 2, 172, { size: 30, bold: true, align: "center", color: level ? GOLD : C.text });
  ui.text(t("plantMore.ocSpeed", { p: OVERCLOCK.POWER[level] }), (X + 152 + R) / 2, 198, {
    ...{ size: 12, align: "center" as const },
    color: level ? VIOLET : C.dim,
  });
  const rate = ratePerMin(m);
  const share = m.working ? coverage(net) : 0;
  const now = rate ? `${rateText(rate.amount * share)} ${rate.unit}` : t("plantMore.ocNoOutput");
  ui.text(t("plantMore.nowReading", { now }), X, 236, { size: 17, bold: true });
  ui.text(`${Math.round(m.working ? drawOf(m) : 0)} kW`, R, 236, {
    size: 17,
    bold: true,
    align: "right",
    color: level ? GOLD : C.text,
  });
  const kw = Math.round(drawOf(m));
  const draw = rate
    ? t("plantMore.ocMax", { rate: rateText(rate.amount), unit: rate.unit, kw })
    : t("plantMore.ocDraw", { kw });
  ui.text(draw, X, 258, { size: 13, color: C.dim });
  button(ui, "oc:insert", t("plantMore.ocInsert"), X, 274, have > 0 && level < OVERCLOCK.SLOTS);
  button(ui, "oc:remove", t("plantMore.ocRemove"), X + 164, 274, level > 0);
}

function button(ui: HoloUI, id: string, text: string, x: number, y: number, enabled: boolean) {
  const hot = ui.region(id, x, y, 158, 42) && enabled;
  ui.fill(x, y, 158, 42, hot ? GOLD : enabled ? "rgba(183,124,255,0.18)" : "rgba(120,140,150,0.08)");
  ui.stroke(x, y, 158, 42, enabled ? VIOLET : "rgba(150,170,180,0.35)");
  const color = hot ? "#1a0a2a" : enabled ? C.text : C.dim;
  ui.text(text, x + 79, y + 22, { size: 15, bold: true, align: "center", color });
}

/** A click on the block: the action, if the player can do it. */
export function overclockClick(id: string, m: MachineState | undefined, cores: number) {
  if (!m || (id !== "oc:insert" && id !== "oc:remove")) return null;
  const insert = id === "oc:insert";
  if (insert ? cores <= 0 || levelOf(m) >= OVERCLOCK.SLOTS : levelOf(m) <= 0) return null;
  return { t: "overclock" as const, id: m.id, op: insert ? ("insert" as const) : ("remove" as const) };
}
