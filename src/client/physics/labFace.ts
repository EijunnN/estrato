import { diagnosis } from "../../shared/control/status";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import type { ScreenFace } from "../machines/machineStatus";
export function labFace(m: MachineState, power: number): ScreenFace {
  const tower = m.type === "cooling_tower";
  return {
    tone: m.tripped ? "off" : m.working && power >= 0.99 ? "ok" : "warn",
    status: m.tripped
      ? t("gravUi.tripped")
      : m.working
        ? t(tower ? "gravUi.cooling" : "gravUi.working")
        : t("gravUi.standby"),
    big: tower ? t("gravUi.loads", { n: m.cooling ?? 0 }) : `${Math.round(m.temperature ?? 20)} °C`,
    side: `${Math.floor(m.water)} L`,
    bar: m.progress,
    rows: [],
    note: diagnosis(m) ?? `${Math.round(m.progress * 100)} %`,
  };
}
