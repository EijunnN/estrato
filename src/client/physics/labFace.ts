import { diagnosis } from "../../shared/control/status";
import type { MachineState } from "../../shared/net/protocol";
import type { ScreenFace } from "../machines/machineStatus";
export function labFace(m: MachineState, power: number): ScreenFace {
  const tower = m.type === "cooling_tower";
  return {
    tone: m.tripped ? "off" : m.working && power >= 0.99 ? "ok" : "warn",
    status: m.tripped ? "CORTE TÉRMICO" : m.working ? (tower ? "ENFRIANDO" : "EN PROCESO") : "EN ESPERA",
    big: tower ? `${m.cooling ?? 0} cargas` : `${Math.round(m.temperature ?? 20)} °C`,
    side: `${Math.floor(m.water)} L`,
    bar: m.progress,
    rows: [],
    note: diagnosis(m) ?? `${Math.round(m.progress * 100)} %`,
  };
}
