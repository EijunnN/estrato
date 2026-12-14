import { ITEMS, type ItemId } from "../../../shared/data/items";
import { MACHINES } from "../../../shared/data/machines";
import { type MsgKey, t } from "../../../shared/i18n/t";
import type { DroneStatus } from "../../../shared/net/droneMsgs";
import type { MachineState } from "../../../shared/net/protocol";
import type { MachineLook } from "../MachineView";
import type { ScreenFace, Tone } from "../machineStatus";

/** What a port's drone is doing, as its display, page and map say it. */
type DroneKey = Extract<MsgKey, `fieldUi.ds${string}` | "fieldUi.faceStandby">;
const DRONE_STATUS: Record<DroneStatus, [Tone, DroneKey]> = {
  none: ["off", "fieldUi.dsNone"],
  dock: ["ok", "fieldUi.dsDock"],
  away: ["ok", "fieldUi.dsAway"],
  charging: ["ok", "fieldUi.dsCharging"],
  no_power: ["off", "fieldUi.dsNoPower"],
  no_target: ["warn", "fieldUi.dsNoTarget"],
  full: ["warn", "fieldUi.dsFull"],
  receive: ["ok", "fieldUi.faceStandby"],
  inbound: ["ok", "fieldUi.dsInbound"],
  standby: ["warn", "fieldUi.faceStandby"],
};

/** A drone status as its tone and its text in the active language. */
export const droneStatusText = (s: DroneStatus): [Tone, string] => [DRONE_STATUS[s][0], t(DRONE_STATUS[s][1])];

export const portStatus = (m: MachineState): DroneStatus =>
  m.droneStatus ?? (m.droneMode === "receive" ? "receive" : m.hasDrone ? "dock" : "none");
const held = (m: MachineState) => Object.values(m.items).reduce((n, v) => n + (v ?? 0), 0);

/** The beacon: steady while its drone flies, charges or one is on its way to it; blinking otherwise. */
export function droneLook(m: MachineState): MachineLook {
  const s = portStatus(m);
  const working = s === "away" || s === "charging" || s === "inbound";
  return { working, powered: m.powered, fill: held(m) / MACHINES.drone_port.capacity, load: 0 };
}

/** A port's display: send or receive and its channel, the drone's status, how full its pad store is and with what. */
export function droneFace(m: MachineState): ScreenFace {
  const cap = MACHINES.drone_port.capacity;
  const n = held(m);
  const [tone, status] = droneStatusText(portStatus(m));
  const rows = (Object.entries(m.items) as Array<[ItemId, number]>)
    .filter(([, k]) => k > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, k]): [string, string] => [ITEMS[id].short, `${k}`]);
  const mode = m.droneMode === "receive" ? t("fieldUi.dfRecv") : t("fieldUi.dfSend");
  const note =
    m.droneMode === "receive" ? t("fieldUi.dfBeltOut") : m.hasDrone ? t("fieldUi.dfBeltIn") : t("fieldUi.dfInstall");
  return { tone, status, big: mode, side: `CH ${m.channel ?? 1}`, bar: n / cap, note: `${n}/${cap} · ${note}`, rows };
}
