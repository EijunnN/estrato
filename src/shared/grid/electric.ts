import { POWER } from "../data/constants";
import type { MachineState } from "../net/protocol";
export type Meter = { kw: number; requested: number; cut: number; branches: number };
export const chargeRate = (m: MachineState) => (m.type === "battery_bank" ? 3600 : POWER.CHARGE_KW);
export const dischargeRate = (m: MachineState) => (m.type === "battery_bank" ? 6000 : POWER.DISCHARGE_KW);
export function geothermalKW(x: number, z: number) {
  const heat = 0.5 + 0.3 * Math.sin(x / 79 + z / 47) + 0.2 * Math.cos(z / 83 - x / 37);
  return Math.round((600 + 1800 * heat) / 10) * 10;
}
export function priority(n: unknown) {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 5 ? n : 3;
}
