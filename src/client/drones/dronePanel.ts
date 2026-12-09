import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { CHANNEL_COLORS, channelColor, DRONE } from "../../shared/drones/flight";
import type { DroneClientMsg } from "../../shared/net/droneMsgs";
import type { MachineState } from "../../shared/net/protocol";
import { C } from "../holo/HoloUI";
import { label } from "../holo/pages/chrome";
import type { HoloContext } from "../holo/pages/context";
import { DRONE_STATUS, portStatus } from "../machines/faces/droneFace";

const TONE = { ok: C.ok, warn: C.amber, off: C.bad } as const;
const MODES = [
  ["send", "ENVÍO"],
  ["receive", "RECEPCIÓN"],
] as const;

/**
 * Drone port (E): send or receive, its channel (◀ ▶, each with its color), its drone (install one from the inventory,
 * or take it back while it is on the pad) and what waits on the pad. Clicks are `drone:<op>[:<value>]`.
 */
export function dronePanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  label(ui, "MODO", 36, 250);
  for (const [k, [mode, text]] of MODES.entries()) {
    const on = (m.droneMode ?? "send") === mode;
    ui.button(`drone:mode:${mode}`, text, 36 + k * 304, 266, 292, 44, true, on ? C.ok : C.cyan);
    if (on) ui.fill(36 + k * 304, 266, 292, 44, "rgba(109,255,176,0.25)");
  }
  const ch = m.channel ?? 1;
  label(ui, "CANAL", 36, 336);
  ui.button(`drone:channel:${ch === 1 ? DRONE.CHANNELS : ch - 1}`, "◀", 36, 352, 44, 44);
  ui.button(`drone:channel:${(ch % DRONE.CHANNELS) + 1}`, "▶", 256, 352, 44, 44);
  ui.stroke(86, 352, 164, 44, channelColor(ch), 3);
  ui.fill(96, 364, 20, 20, channelColor(ch));
  ui.text(`CANAL ${ch}`, 126, 381, { size: 20, bold: true, color: channelColor(ch) });
  const same = [...c.machines()].filter((o) => o.type === "drone_port" && o.id !== m.id && o.channel === ch);
  const rx = same.filter((o) => o.droneMode === "receive").length;
  const tx = same.length - rx;
  ui.text(`Otros en este canal: ${rx} en recepción · ${tx} en envío`, 316, 381, { size: 14, color: C.dim });
  CHANNEL_COLORS.forEach((col, i) => {
    ui.fill(316 + i * 38, 356, 30, 4, i + 1 === ch ? col : "rgba(79,224,255,0.15)");
  });

  const status = portStatus(m);
  const [tone, text] = DRONE_STATUS[status];
  label(ui, "DRON DE CARGA", 36, 422);
  ui.text(text, 36, 462, { size: 22, bold: true, color: TONE[tone] });
  const have = c.inventory.drone ?? 0;
  if (m.hasDrone) ui.button("drone:remove", "RETIRAR DRON", 400, 436, 232, 44, status !== "away", C.amber);
  else ui.button("drone:install", `INSTALAR DRON · ${have}`, 400, 436, 232, 44, have > 0, C.ok);
  const hint =
    status === "away"
      ? "Vuelve solo cuando termine el viaje"
      : m.droneMode === "receive"
        ? "Los drones de su canal aterrizan aquí"
        : m.hasDrone
          ? `Sale con ${DRONE.BATCH} de un objeto, o con lo que haya tras ${DRONE.WAIT} s`
          : "Fabrica uno en Logística y pulsa INSTALAR";
  ui.text(hint, 36, 490, { size: 14, color: C.dim });

  const cap = MACHINES.drone_port.capacity;
  const items = (Object.entries(m.items) as Array<[ItemId, number]>).filter(([, n]) => n > 0);
  const used = items.reduce((s, [, n]) => s + n, 0);
  label(ui, `EN LA PLATAFORMA · ${used} / ${cap}`, 36, 522);
  ui.bar(36, 536, 596, 14, used / cap, used >= cap ? C.amber : ITEMS.drone_port.color);
  if (items.length === 0) ui.text("Vacía", 36, 580, { size: 15, color: C.dim });
  items.slice(0, 3).forEach(([id, n], i) => {
    const x = 36 + i * 200;
    ui.itemIcon(id, x, 562, 26);
    ui.text(`${ITEMS[id].short} · ${n}`, x + 34, 581, { size: 15, bold: true });
  });
}

/** A click on the panel as the message for the server, or null. */
export function droneClick(id: string, port: number): DroneClientMsg | null {
  const [, op, value] = id.split(":");
  if (op === "mode" && (value === "send" || value === "receive")) return { t: "drone", id: port, op, mode: value };
  if (op === "channel") return { t: "drone", id: port, op, channel: Number(value) };
  if (op === "install" || op === "remove") return { t: "drone", id: port, op };
  return null;
}

/** The port's line in the header: what its drone is doing, in its tone. */
export function droneHeader(m: MachineState): [string, string] {
  const [tone, text] = DRONE_STATUS[portStatus(m)];
  return [`${m.droneMode === "receive" ? "RECEPCIÓN" : "ENVÍO"} · CANAL ${m.channel ?? 1} · ${text}`, TONE[tone]];
}
