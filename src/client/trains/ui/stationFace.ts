import { ITEMS, type ItemId } from "../../../shared/data/items";
import { MACHINES } from "../../../shared/data/machines";
import { type MsgKey, t } from "../../../shared/i18n/t";
import type { MachineState } from "../../../shared/net/protocol";
import type { StationStatus } from "../../../shared/trains/trainState";
import type { MachineLook } from "../../machines/MachineView";
import type { ScreenFace, Tone } from "../../machines/machineStatus";

/** Each line's color (the station's page, screen tag, map and compass). */
export const LINE_COLORS = ["#4fe0ff", "#ffb43a", "#c49bff", "#6dffb0"] as const;
export const lineColor = (line: number) => LINE_COLORS[(line - 1) % LINE_COLORS.length] ?? LINE_COLORS[0];

/** What a station's train is doing, as its display, page and map say it. */
type StationKey = Extract<
  MsgKey,
  `fieldUi.ts${string}` | "fieldUi.faceStandby" | "fieldUi.dsNoPower" | "fieldUi.dsFull"
>;
const STATION_STATUS: Record<StationStatus, [Tone, StationKey]> = {
  empty: ["off", "fieldUi.tsNone"],
  inbound: ["ok", "fieldUi.tsInbound"],
  moving: ["ok", "fieldUi.tsMoving"],
  loading: ["ok", "fieldUi.tsLoading"],
  unloading: ["ok", "fieldUi.tsUnloading"],
  departing: ["ok", "fieldUi.tsDeparting"],
  idle: ["warn", "fieldUi.faceStandby"],
  no_power: ["off", "fieldUi.dsNoPower"],
  dest_full: ["warn", "fieldUi.dsFull"],
  no_route: ["warn", "fieldUi.tsNoRoute"],
};

/** A station status as its tone and its text in the active language. */
export const stationStatusText = (s: StationStatus): [Tone, string] => [STATION_STATUS[s][0], t(STATION_STATUS[s][1])];

export const stationStatus = (m: MachineState): StationStatus => m.trainStatus ?? "empty";
const held = (m: MachineState) => Object.values(m.items).reduce((n, v) => n + (v ?? 0), 0);

/** The beacon: steady while a train loads, unloads or is on its way; blinking otherwise. */
export function stationLook(m: MachineState): MachineLook {
  const s = stationStatus(m);
  const working = s === "loading" || s === "unloading" || s === "inbound" || s === "departing";
  return { working, powered: m.powered, fill: held(m) / MACHINES.train_station.capacity, load: 0 };
}

/** A station's display: load or unload and its line, its train's status, how full its store is and with what. */
export function stationFace(m: MachineState): ScreenFace {
  const cap = MACHINES.train_station.capacity;
  const n = held(m);
  const [tone, status] = stationStatusText(stationStatus(m));
  const rows = (Object.entries(m.items) as Array<[ItemId, number]>)
    .filter(([, k]) => k > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, k]): [string, string] => [ITEMS[id].short, `${k}`]);
  const unload = m.trainMode === "unload";
  const note = t(unload ? "fieldUi.sfBeltOut" : "fieldUi.sfBeltIn");
  return {
    ...{ tone, status, big: t(unload ? "fieldUi.spUnload" : "fieldUi.spLoad"), side: `L${m.trainLine ?? 1}` },
    ...{ bar: n / cap, note: `${n}/${cap} · ${note}`, rows },
  };
}
