import { MACHINES } from "../../../shared/data/machines";
import { COUPLER, FIELD, FIELD_MODES, fieldReach } from "../../../shared/gravity/fields";
import { t } from "../../../shared/i18n/t";
import type { MachineState } from "../../../shared/net/protocol";
import { drawOf } from "../../../shared/overclock/overclock";
import type { NetworkStats } from "../../../shared/rules/network";
import { C } from "../../holo/HoloUI";
import { label } from "../../holo/pages/chrome";
import type { HoloAction, HoloContext } from "../../holo/pages/context";
import { netLine, rows } from "../../holo/pages/machine/common";

export const VIOLET = "#b39bff";
const units = (m: MachineState) => Object.values(m.items).reduce((n, v) => n + (v ?? 0), 0);
/** "now / at full work" in kW. */
export const power = (m: MachineState) => `${Math.round(m.working ? drawOf(m) : 0)} / ${Math.round(drawOf(m))} kW`;

/** A field generator: its four modes, its radius, and what that costs. */
export function field(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  label(ui, t("gravUi.fieldMode"), 36, 240);
  FIELD_MODES.forEach((mode, i) => {
    const x = 36 + (i % 2) * 300;
    const y = 252 + Math.floor(i / 2) * 44;
    const text = `${mode.name.toUpperCase()} · ${Math.round(mode.gravity * 100)} % g`;
    if ((m.field ?? 0) === i) {
      ui.fill(x, y, 296, 38, "rgba(179,155,255,0.25)");
      ui.stroke(x, y, 296, 38, VIOLET, 2);
      ui.text(`● ${text}`, x + 148, y + 20, { size: 14, bold: true, align: "center", maxW: 284 });
    } else ui.button(`grav:field:${i}`, text, x, y, 296, 38, true, VIOLET, 14);
  });
  const reach = fieldReach(m);
  label(ui, t("gravUi.reach"), 36, 362);
  ui.button("grav:reach:-1", "−", 36, 376, 56, 40, reach > FIELD.MIN, C.cyan, 22);
  ui.text(`${reach} m`, 334, 397, { size: 26, bold: true, align: "center" });
  ui.button("grav:reach:1", "+", 576, 376, 56, 40, reach < FIELD.MAX, C.cyan, 22);
  ui.bar(104, 420, 460, 6, (reach - FIELD.MIN) / (FIELD.MAX - FIELD.MIN), VIOLET);
  const on = (m.field ?? 0) > 0;
  const state = !on ? t("gravUi.fieldOff") : m.working ? t("gravUi.fieldOn") : t("gravUi.fieldNoPower");
  ui.text(state, 36, 452, { size: 16, color: !on ? C.dim : m.working ? C.ok : C.bad });
  rows(
    c,
    [
      [t("gravUi.fieldDraw"), power(m)],
      [t("gravUi.grid"), netLine(net)],
    ],
    486,
  );
}

/** A coupler terminal: which way it works, its channel, its partner and what it holds. */
export function coupler(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const sends = m.droneMode !== "receive";
  const ch = m.channel ?? 1;
  const partner = m.partner != null ? c.machineById(m.partner) : undefined;
  label(ui, t("gravUi.terminal"), 36, 240);
  ui.button(
    "grav:mode:send",
    sends ? `● ${t("gravUi.sends")}` : t("gravUi.sends"),
    36,
    252,
    296,
    38,
    !sends && units(m) === 0,
    C.cyan,
    15,
  );
  ui.button(
    "grav:mode:receive",
    sends ? t("gravUi.receives") : `● ${t("gravUi.receives")}`,
    336,
    252,
    296,
    38,
    sends && units(m) === 0,
    C.amber,
    15,
  );
  label(ui, t("gravUi.linkChannel"), 36, 318);
  ui.button("grav:channel:-1", "−", 36, 332, 56, 40, ch > 1, C.cyan, 22);
  ui.text(t("gravUi.channel", { n: ch }), 334, 353, { size: 24, bold: true, align: "center" });
  ui.button("grav:channel:1", "+", 576, 332, 56, 40, ch < COUPLER.CHANNELS, C.cyan, 22);
  const far = partner ? Math.round(Math.hypot(partner.x - m.x, partner.z - m.z)) : 0;
  const link = !sends
    ? t("gravUi.waitSender")
    : partner
      ? t("gravUi.linked", { id: partner.id, far })
      : t("gravUi.noReceiver", { ch, range: COUPLER.RANGE });
  ui.text(link, 36, 400, { size: 17, bold: true, color: !sends || partner ? C.ok : C.amber });
  ui.bar(36, 414, 596, 8, units(m) / MACHINES.grav_coupler.capacity, VIOLET);
  const rate = t("gravUi.rate", { rate: COUPLER.RATE });
  rows(
    c,
    [
      [t("gravUi.inTransit"), `${units(m)} / ${MACHINES.grav_coupler.capacity}`],
      [t("gravUi.delivered"), `${m.stored}`],
      [t("gravUi.flow"), rate],
      [t("gravUi.draw"), power(m)],
      [t("gravUi.grid"), netLine(net)],
    ],
    446,
  );
  ui.button("op:take", t("gravUi.take"), 474, 590, 158, 36, units(m) > 0, C.ok);
}

/** A click on one of its own buttons ("grav:..."), as the message that sets it; undefined if it is not one. */
export function gravityClick(id: string, m: MachineState | undefined): HoloAction | null | undefined {
  if (!id.startsWith("grav:")) return undefined;
  if (!m) return null;
  const [, what, value] = id.split(":");
  const base = { t: "gravity_set" as const, id: m.id };
  if (what === "field") return { ...base, field: Number(value) };
  if (what === "reach") return { ...base, reach: fieldReach(m) + Number(value) * FIELD.STEP };
  if (what === "channel") return { ...base, channel: (m.channel ?? 1) + Number(value) };
  return what === "mode" && (value === "send" || value === "receive") ? { ...base, mode: value } : null;
}
