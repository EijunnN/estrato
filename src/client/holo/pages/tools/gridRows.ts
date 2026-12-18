import { t } from "../../../../shared/i18n/t";
import type { NetworkStats } from "../../../../shared/rules/network";
import { gridLoad } from "../../../machines/faces/gridLoad";
import { C } from "../../HoloUI";

export function gridColor(net: NetworkStats) {
  if (!net.capacityKW && !net.demandKW) return C.dim;
  const { tone } = gridLoad(net);
  return tone === "off" ? C.bad : tone === "warn" ? C.amber : C.ok;
}
export function gridRow(net: NetworkStats): [string, string, string] {
  const { value, short } = gridLoad(net);
  return [t("status.gridDemand"), short ? `${value} · ${short}` : value, gridColor(net)];
}
export function outputRow(net: NetworkStats, load: number, kw: number): [string, string, string] {
  return [t("status.genOutput"), `${Math.round(load * 100)} % · ${Math.round(load * kw)} / ${kw} kW`, gridColor(net)];
}
export function gridWarning(net: NetworkStats): [string, string] | undefined {
  const { status, short } = gridLoad(net);
  if (status) return [short ? `${status} · ${short}` : status, gridColor(net)];
}
