import { t } from "../../../shared/i18n/t";
import type { NetworkStats } from "../../../shared/rules/network";

type Grid = Pick<NetworkStats, "capacityKW" | "demandKW">;

/** Network load is independent of an individual unit's dispatch or battery charging. */
export function gridLoad({ capacityKW: cap, demandKW: need }: Grid) {
  const gap = need - cap;
  const overloaded = gap > 1e-6;
  const high = need > cap * 0.85;
  const tone = overloaded ? "off" : high ? "warn" : "ok";
  const status = overloaded
    ? t("status.gridOver")
    : high
      ? t(gap >= -1e-6 ? "status.gridLimit" : "status.gridHigh")
      : "";
  const short = overloaded ? t("status.gridShort", { kw: Math.ceil(gap - 1e-6) }) : "";
  const value = `${Math.round(need)} / ${Math.round(cap)} kW`;
  return { tone, status, short, value } as const;
}
