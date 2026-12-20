import { speed, units } from "../../shared/freight/fleet";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { C } from "../holo/HoloUI";
import type { HoloContext } from "../holo/pages/context";

export function fleetPanel(c: HoloContext, m: MachineState) {
  const { ui } = c,
    f = m.freight,
    s = f?.service,
    tank = m.road?.tank;
  const button = (key: string, label: string, i: number, enabled = true, on = false) =>
    ui.button(
      `train:${key}`,
      label,
      36 + (i % 3) * 202,
      269 + Math.floor(i / 3) * 44,
      192,
      37,
      enabled,
      on ? C.ok : C.cyan,
      14,
    );
  const line = (text: string, y: number, color: string = C.dim) => ui.text(text, 36, y, { size: 15, color, maxW: 595 });
  line(`ATLAS  /  L${m.trainLine}   ·   ${f?.stops?.map((id) => `#${id}`).join(" → ") || "AUTO"}`, 249, C.cyan);
  button("route", `→ ${f?.route ? `#${f.route}` : "AUTO"} ›`, 0);
  button("schedule", t("industry.fleetStop"), 1, !!f?.route || !!f?.stops?.length, !!f?.stops?.length);
  button("interval", `${t("industry.fleetInterval")} · ${f?.interval ?? 0} s`, 2, true, !!f?.interval);
  button("tankTruck", `${t("industry.fleetTank")}  ${tank ? "−" : "+"}`, 3, !!m.road, !!tank);
  button("fleet", `‹ ${t("industry.fleetBack")}`, 5);
  if (!s) {
    button("record", t("industry.fleetRecord"), 4);
    button("airlift", "CONDOR · VTOL", 6, m.trainMode === "load" && !!f?.route);
    button("dig", t("industry.fleetDig"), 7, m.trainMode === "load");
    line(t("industry.fleetTrace"), 428, C.text);
    line(t("industry.fleetRoad"), 454);
    line(t("industry.fleetAir"), 480);
    line(t("industry.fleetMine"), 506);
  } else {
    button("pauseFleet", t(s.paused ? "industry.fleetResume" : "industry.fleetPause"), 4, true, !!s.paused);
    button("recover", t("industry.fleetRecover"), 6, !Object.values(s.cargo).some(Boolean));
    button("boost", `G6 · ${s.boost ? "−" : "+"} 1 CORE`, 7, s.kind !== "record", !!s.boost);
    const n = Object.values(s.cargo).reduce((a, b) => a + b, 0);
    line(
      units[s.kind].name +
        "  " +
        (s.returning ? "←" : "→") +
        " #" +
        s.target +
        "   ·   " +
        Math.round(s.length) +
        " m    ·    " +
        Math.ceil(((1 - s.progress) * s.length) / speed(s)) +
        " s",
      428,
      C.text,
    );
    ui.bar(36, 440, 590, 7, s.progress, C.cyan);
    line(
      "▣  " +
        n +
        " / " +
        units[s.kind].capacity +
        "     Σ " +
        s.delivered +
        "     ⚡ " +
        Math.round(100 * (s.charge ?? 0)) +
        " %",
      478,
      C.ok,
    );
    line(t("industry.fleetCharge"), 510);
  }
  if (tank)
    line(
      "TITAN  /  " +
        (tank.fluid ?? "—") +
        "   " +
        Math.floor(tank.litres) +
        " / 1200 L     Σ " +
        Math.floor(m.road!.delivered) +
        " L",
      544,
      C.cyan,
    );
  if (f?.cooldown) line(`ATLAS  ·  T−${Math.ceil(f.cooldown)} s`, 578, C.amber);
}
