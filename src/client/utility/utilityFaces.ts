import { MACHINES } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { UTILITY } from "../../shared/utility/catalog";
import type { MachineLook } from "../machines/MachineView";
import type { ScreenFace } from "../machines/machineStatus";
import { radarScan } from "./radarScan";

/** How a utility tower shows on its model: on while it works (no gauge). */
export function utilityLook(m: MachineState): MachineLook {
  return { working: m.working, powered: m.powered, fill: 0, load: m.working ? 1 : 0 };
}

/** What one working radar tower reveals: deposits by kind and the uncollected cores. */
export function radarCounts(m: MachineState) {
  const seen = m.working ? radarScan.of([m]) : { deposits: [], cores: [] };
  const byOre = new Map<string, number>();
  for (const d of seen.deposits) byOre.set(d.type, (byOre.get(d.type) ?? 0) + 1);
  return { deposits: seen.deposits.length, cores: seen.cores.length, byOre };
}

/** The towers' displays: a floodlight's state and draw; a radar's range and what it found. */
export function utilityFace(m: MachineState, power: number): ScreenFace {
  const kw = MACHINES[m.type].drawKW;
  const low = m.working && power < 0.99;
  const tone = !m.powered ? "off" : low ? "warn" : "ok";
  const status = !m.powered
    ? t("fieldUi.faceNoGrid")
    : low
      ? t("fieldUi.facePowerPct", { n: Math.round(power * 100) })
      : m.type === "floodlight"
        ? t("fieldUi.ufLit")
        : t("fieldUi.ufSweeping");
  if (m.type === "floodlight")
    return {
      tone,
      status,
      big: m.working ? t("fieldUi.ufLight") : "—",
      side: `${kw} kW`,
      bar: m.working ? power : 0,
      note: t("fieldUi.ufTurnOff"),
      rows: [],
    };
  const n = radarCounts(m);
  return {
    ...{ tone, status, big: `${UTILITY.RADAR_RADIUS} m`, side: `${kw} kW`, bar: m.working ? power : 0, note: "" },
    rows: [
      [t("fieldUi.ufDeposits"), String(n.deposits)],
      [t("fieldUi.ufCores"), String(n.cores)],
    ],
  };
}
