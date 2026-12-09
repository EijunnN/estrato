import { ITEMS, type ItemId } from "../../../shared/data/items";
import { MACHINES } from "../../../shared/data/machines";
import type { MachineState } from "../../../shared/net/protocol";
import type { TrainClientMsg } from "../../../shared/net/trainMsgs";
import { TRAIN } from "../../../shared/trains/motion";
import { C } from "../../holo/HoloUI";
import { label } from "../../holo/pages/chrome";
import type { HoloContext } from "../../holo/pages/context";
import { LINE_COLORS, lineColor, STATION_STATUS, stationStatus } from "./stationFace";

const TONE = { ok: C.ok, warn: C.amber, off: C.bad } as const;
const MODES = [
  ["load", "CARGA"],
  ["unload", "DESCARGA"],
] as const;
/** The train stands here (it can be taken back). */
const STOPPED = new Set(["loading", "unloading", "departing", "idle", "no_power", "dest_full", "no_route"]);

/**
 * Train station (E): load or unload, its line (L1–L4, each with its color), its train (deploy one from the inventory,
 * or take back the one stopped here with its cargo) and what its store holds. Clicks are `train:<op>[:<value>]`.
 */
export function stationPanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  label(ui, "MODO", 36, 250);
  for (const [k, [mode, text]] of MODES.entries()) {
    const on = (m.trainMode ?? "load") === mode;
    ui.button(`train:mode:${mode}`, text, 36 + k * 304, 266, 292, 44, true, on ? C.ok : C.cyan);
    if (on) ui.fill(36 + k * 304, 266, 292, 44, "rgba(109,255,176,0.25)");
  }
  const line = m.trainLine ?? 1;
  label(ui, "LÍNEA", 36, 336);
  LINE_COLORS.forEach((col, i) => {
    const on = line === i + 1;
    ui.button(`train:line:${i + 1}`, `L${i + 1}`, 36 + i * 76, 352, 66, 44, true, col);
    if (on) ui.fill(36 + i * 76, 352, 66, 44, `${col}44`);
  });
  const same = [...c.machines()].filter((o) => o.type === "train_station" && o.id !== m.id && o.trainLine === line);
  const rx = same.filter((o) => o.trainMode === "unload").length;
  ui.text(`Otras en L${line}: ${rx} de descarga · ${same.length - rx} de carga`, 352, 381, {
    size: 14,
    color: lineColor(line),
  });

  const status = stationStatus(m);
  const [tone, text] = STATION_STATUS[status];
  label(ui, "TREN ELÉCTRICO", 36, 422);
  ui.text(text, 36, 462, { size: 22, bold: true, color: TONE[tone] });
  const have = c.inventory.train ?? 0;
  if (STOPPED.has(status)) ui.button("train:retire", "RETIRAR TREN", 400, 436, 232, 44, true, C.amber);
  else ui.button("train:deploy", `DESPLEGAR TREN · ${have}`, 400, 436, 232, 44, have > 0 && status === "empty", C.ok);
  const hint =
    status === "empty"
      ? have > 0
        ? "Despliega un tren: trabajará la línea de esta estación"
        : "Fabrica un tren en Logística y pulsa DESPLEGAR"
      : status === "moving" || status === "inbound"
        ? "Se puede retirar cuando esté parado aquí"
        : `Lleva ${TRAIN.CAPACITY} como máximo · E sobre la locomotora: subir`;
  ui.text(hint, 36, 490, { size: 14, color: C.dim });

  const cap = MACHINES.train_station.capacity;
  const items = (Object.entries(m.items) as Array<[ItemId, number]>).filter(([, n]) => n > 0);
  const used = items.reduce((s, [, n]) => s + n, 0);
  label(ui, `ALMACÉN · ${used} / ${cap}`, 36, 522);
  ui.bar(36, 536, 596, 14, used / cap, used >= cap ? C.amber : lineColor(line));
  if (items.length === 0) ui.text("Vacío", 36, 580, { size: 15, color: C.dim });
  items.slice(0, 3).forEach(([id, n], i) => {
    const x = 36 + i * 200;
    ui.itemIcon(id, x, 562, 26);
    ui.text(`${ITEMS[id].short} · ${n}`, x + 34, 581, { size: 15, bold: true });
  });
}

/** A rail pillar (E): what it is for. */
export function pillarPanel(c: HoloContext) {
  label(c.ui, "PILAR DE VÍA", 36, 250);
  const text =
    "Apoya la vía entre dos tramos (sobre el agua, a 2,5 m del mar con su columna hasta el fondo). Con dos vías en un mismo lado hace de desvío: los trenes eligen el camino más corto a su destino.";
  c.ui.wrap(text, 36, 290, 596, 24, { size: 17 });
}

/** A click on the panel as the message for the server, or null. */
export function stationClick(id: string, station: number): Extract<TrainClientMsg, { t: "train" }> | null {
  const [, op, value] = id.split(":");
  if (op === "mode" && (value === "load" || value === "unload")) return { t: "train", id: station, op, mode: value };
  if (op === "line") return { t: "train", id: station, op, line: Number(value) };
  if (op === "deploy" || op === "retire") return { t: "train", id: station, op };
  return null;
}

/** The station's line in the header: mode, line and what its train is doing, in its tone. */
export function stationHeader(m: MachineState): [string, string] {
  const [tone, text] = STATION_STATUS[stationStatus(m)];
  return [`${m.trainMode === "unload" ? "DESCARGA" : "CARGA"} · L${m.trainLine ?? 1} · ${text}`, TONE[tone]];
}
