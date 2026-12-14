import { EN_BEATS, EN_ROLES } from "../i18n/catalog/en/campaign/horizon/dawn";
import { localize } from "../i18n/localize";
import { t } from "../i18n/t";
import { bufferCap, SECTORS } from "./corona";
import type { HState } from "./model";

/** Primer amanecer: what the crown must prove before it can be commissioned, and how the event runs. */
export const DAWN = {
  /** Seconds of the sequence; of running without a stop for a sector to count as synchronised. */
  ...{ S: 54, SYNC_S: 60 },
  /** Cooling: every running sector under COOL_MAX % for COOL_S seconds. Delivery: FLOW_MW used for FLOW_S. */
  ...{ COOL_S: 60, COOL_MAX: 70, FLOW_MW: 20, FLOW_S: 120 },
  ...{ RESERVE: 1500, SHIPMENTS: 3 },
  /** An armed key holds this long; a station nobody is at is covered by AURA after ASSIST_S. */
  ...{ ARM_S: 40, ASSIST_S: 12 },
} as const;
/** The three stations of the commissioning console and the region each is operated from. */
export interface Role {
  name: string;
  zone: "deep" | "station" | "ground";
  where: string;
  line: "dawn_cal" | "dawn_pow" | "dawn_heat";
}
export const ROLES: readonly Role[] = [
  { name: "Calibración", zone: "deep", where: "la base profunda", line: "dawn_cal" },
  { name: "Potencia", zone: "station", where: "la estación", line: "dawn_pow" },
  { name: "Disipación", zone: "ground", where: "la superficie", line: "dawn_heat" },
];
localize("roles", Object.fromEntries(ROLES.map((r) => [r.zone, r])), { en: EN_ROLES }, ["name", "where"]);
/** Real figures of the room when the crown lit (kept since G8.1: nothing older was recorded). */
export interface Summary {
  clock: number;
  data: number;
  probesLost: number;
  trips: number;
  freight: number;
  rescues: number;
  deliveredMJ: number;
  peakKW: number;
  arcs: number;
  blocks: number;
  receivers: number;
  crew: string[];
}
export interface Dawn {
  /** Seconds the cooling and the delivery have held without a break. */
  coolS: number;
  flowS: number;
  /** Project clock at which each station's key counts as turned (0: not armed), and who turned it. */
  armed: number[];
  by: string[];
  /** Project clock when the sequence began (0: never), and whether it has finished. */
  at: number;
  done: boolean;
  summary?: Summary;
}
export const freshDawn = (): Dawn => ({ coolS: 0, flowS: 0, armed: [0, 0, 0], by: ["", "", ""], at: 0, done: false });
export interface Req {
  name: string;
  ok: boolean;
  /** Where it stands and, when unmet, why. */
  text: string;
  /** 0..1 for the console's bar. */
  k: number;
}
/** The five requirements, each measured by the server: what is built is not enough, it has to be running. */
export function requirements(h: HState): Req[] {
  const g = h.grid;
  const synced = g.sectors.filter((s) => s.on && s.up >= DAWN.SYNC_S).length;
  const built = g.sectors.filter((s) => s.spine && s.arc && s.converter).length;
  const faults = g.sectors.filter((s) => s.fault && !s.on).length;
  const hot = Math.max(0, ...g.sectors.filter((s) => s.on).map((s) => s.heat));
  const used = g.flow.orbit + g.flow.ground;
  const req = (name: string, k: number, good: string, bad: string): Req => ({
    name,
    ok: k >= 1,
    k: Math.min(1, k),
    text: k >= 1 ? good : bad,
  });
  return [
    req(
      t("horizon.reqSync"),
      synced / SECTORS,
      t("horizon.reqSyncGood", { total: SECTORS }),
      built < SECTORS
        ? t("horizon.reqSyncBuild", { n: synced, total: SECTORS, missing: SECTORS - built })
        : faults
          ? t("horizon.reqSyncFault", { n: synced, total: SECTORS, faults })
          : t("horizon.reqSyncWait", { n: synced, total: SECTORS, s: DAWN.SYNC_S }),
    ),
    req(
      t("horizon.reqCool"),
      synced ? h.dawn.coolS / DAWN.COOL_S : 0,
      t("horizon.reqCoolGood", { max: DAWN.COOL_MAX, s: DAWN.COOL_S }),
      !synced
        ? t("horizon.reqCoolNone")
        : hot >= DAWN.COOL_MAX
          ? t("horizon.reqCoolHot", { pct: Math.round(hot) })
          : t("horizon.reqCoolWait", { done: Math.floor(h.dawn.coolS), total: DAWN.COOL_S }),
    ),
    req(
      t("horizon.reqLogistics"),
      h.lanes.length ? Math.min(1, h.supplied / DAWN.SHIPMENTS) : 0,
      t("horizon.reqLogisticsGood", { n: h.supplied }),
      h.lanes.length
        ? t("horizon.reqLogisticsWait", { n: h.supplied, total: DAWN.SHIPMENTS })
        : t("horizon.reqLogisticsNone"),
    ),
    req(
      t("horizon.reqReserve"),
      g.buffer / DAWN.RESERVE,
      t("horizon.reqReserveGood", { mj: Math.round(g.buffer) }),
      t("horizon.reqReserveWait", { mj: Math.round(g.buffer), need: DAWN.RESERVE, cap: bufferCap(g.sectors) }),
    ),
    req(
      t("horizon.reqFlow"),
      h.dawn.flowS / DAWN.FLOW_S,
      t("horizon.reqFlowGood", { mw: DAWN.FLOW_MW, s: DAWN.FLOW_S }),
      used < DAWN.FLOW_MW
        ? t("horizon.reqFlowLow", { used: used.toFixed(1), mw: DAWN.FLOW_MW })
        : t("horizon.reqFlowWait", { done: Math.floor(h.dawn.flowS), total: DAWN.FLOW_S }),
    ),
  ];
}
/** The sequence, by seconds since it began: what happens, and the line AURA says as each beat starts. */
export const BEATS: { t: number; name: string; line?: `dawn_${"go" | "capture" | "link" | "final"}` }[] = [
  { t: 0, name: "Silencio", line: "dawn_go" },
  { t: 9, name: "Anclas, anillos y lentes" },
  { t: 20, name: "Captura de flujo", line: "dawn_capture" },
  { t: 32, name: "Transmisión a la estación" },
  { t: 40, name: "Recepción planetaria", line: "dawn_link" },
  { t: 47, name: "Primer amanecer", line: "dawn_final" },
];
localize("beats", Object.fromEntries(BEATS.map((b) => [b.t, b])), { en: EN_BEATS }, ["name"]);
export const beatAt = (t: number) => BEATS.findLastIndex((b) => t >= b.t);
/** How lit the crown is during the sequence, 0..1 (1 from the capture on). */
export const ignition = (t: number) => Math.min(1, Math.max(0, (t - 20) / 10));
