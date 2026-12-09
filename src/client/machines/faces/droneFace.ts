import { ITEMS, type ItemId } from "../../../shared/data/items";
import { MACHINES } from "../../../shared/data/machines";
import type { DroneStatus } from "../../../shared/net/droneMsgs";
import type { MachineState } from "../../../shared/net/protocol";
import type { MachineLook } from "../MachineView";
import type { ScreenFace, Tone } from "../machineStatus";

/** What a port's drone is doing, as its display, page and map say it. */
export const DRONE_STATUS: Record<DroneStatus, [Tone, string]> = {
  none: ["off", "SIN DRON"],
  dock: ["ok", "EN PLATAFORMA"],
  away: ["ok", "EN VUELO"],
  charging: ["ok", "RECARGANDO"],
  no_power: ["off", "SIN ENERGÍA"],
  no_target: ["warn", "SIN DESTINO"],
  full: ["warn", "DESTINO LLENO"],
  receive: ["ok", "EN ESPERA"],
  inbound: ["ok", "DRON EN CAMINO"],
  standby: ["warn", "EN ESPERA"],
};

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
  const [tone, status] = DRONE_STATUS[portStatus(m)];
  const rows = (Object.entries(m.items) as Array<[ItemId, number]>)
    .filter(([, k]) => k > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, k]): [string, string] => [ITEMS[id].short, `${k}`]);
  const mode = m.droneMode === "receive" ? "RECEP" : "ENVÍO";
  const note =
    m.droneMode === "receive" ? "Sale por cinta lo que traen" : m.hasDrone ? "Carga por cinta" : "Instala un dron (E)";
  return { tone, status, big: mode, side: `CH ${m.channel ?? 1}`, bar: n / cap, note: `${n}/${cap} · ${note}`, rows };
}
