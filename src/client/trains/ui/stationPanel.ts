import { ITEMS, type ItemId } from "../../../shared/data/items";
import { actions, storeSize } from "../../../shared/freight/config";
import { t } from "../../../shared/i18n/t";
import type { MachineState } from "../../../shared/net/protocol";
import type { TrainClientMsg } from "../../../shared/net/trainMsgs";
import { TRAIN } from "../../../shared/trains/motion";
import { dispatchPanel } from "../../freight/panel";
import { fleetPanel } from "../../heavy/panel";
import { C } from "../../holo/HoloUI";
import { label } from "../../holo/pages/chrome";
import type { HoloContext } from "../../holo/pages/context";
import { LINE_COLORS, lineColor, stationStatus, stationStatusText } from "./stationFace";

const TONE = { ok: C.ok, warn: C.amber, off: C.bad } as const;
const MODES = [
  ["load", "fieldUi.spLoad"],
  ["unload", "fieldUi.spUnload"],
] as const;
/** The train stands here (it can be taken back). */
const STOPPED = new Set(["loading", "unloading", "departing", "idle", "no_power", "dest_full", "no_route"]);

/**
 * Train station (E): load or unload, its line (L1–L4, each with its color), its train (deploy one from the inventory,
 * or take back the one stopped here with its cargo) and what its store holds. Clicks are `train:<op>[:<value>]`.
 */
export function stationPanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  ui.button("train:atlas", m.red ? "● ATLAS" : "ATLAS ›", 423, 230, 202, 31, true, m.red ? C.bad : C.cyan, 15);
  if (c.sel.atlas === m.id) return c.sel.fleet === m.id ? fleetPanel(c, m) : dispatchPanel(c, m);
  label(ui, t("fieldUi.dpMode"), 36, 250);
  for (const [k, [mode, text]] of MODES.entries()) {
    const on = (m.trainMode ?? "load") === mode;
    ui.button(`train:mode:${mode}`, t(text), 36 + k * 304, 266, 292, 44, true, on ? C.ok : C.cyan);
    if (on) ui.fill(36 + k * 304, 266, 292, 44, "rgba(109,255,176,0.25)");
  }
  const line = m.trainLine ?? 1;
  label(ui, t("fieldUi.spLine"), 36, 336);
  LINE_COLORS.forEach((col, i) => {
    const on = line === i + 1;
    ui.button(`train:line:${i + 1}`, `L${i + 1}`, 36 + i * 76, 352, 66, 44, true, col);
    if (on) ui.fill(36 + i * 76, 352, 66, 44, `${col}44`);
  });
  const same = [...c.machines()].filter((o) => o.type === "train_station" && o.id !== m.id && o.trainLine === line);
  const rx = same.filter((o) => o.trainMode === "unload").length;
  ui.text(t("fieldUi.spOthers", { line, rx, tx: same.length - rx }), 352, 381, {
    size: 14,
    color: lineColor(line),
  });

  const status = stationStatus(m);
  const [tone, text] = stationStatusText(status);
  label(ui, t("fieldUi.spElectric"), 36, 422);
  ui.text(text, 36, 462, { size: 22, bold: true, color: TONE[tone] });
  const have = c.inventory.train ?? 0;
  if (STOPPED.has(status)) ui.button("train:retire", t("fieldUi.spRetire"), 400, 436, 232, 44, true, C.amber);
  else
    ui.button("train:deploy", t("fieldUi.spDeploy", { have }), 400, 436, 232, 44, have > 0 && status === "empty", C.ok);
  const hint =
    status === "empty"
      ? have > 0
        ? t("fieldUi.spHintDeploy")
        : t("fieldUi.spHintMake")
      : status === "moving" || status === "inbound"
        ? t("fieldUi.spHintRetire")
        : t("fieldUi.spHintCap", { n: TRAIN.CAPACITY });
  ui.text(hint, 36, 490, { size: 14, color: C.dim, maxW: 350 });
  if (STOPPED.has(status)) ui.button("train:tanker", t("petro.uiTanker"), 400, 484, 232, 26, true, "#7fd0ff", 12);

  const cap = storeSize(m);
  const items = (Object.entries(m.items) as Array<[ItemId, number]>).filter(([, n]) => n > 0);
  const used = items.reduce((s, [, n]) => s + n, 0);
  label(ui, t("fieldUi.spStore", { used, cap }), 36, 522);
  ui.bar(36, 536, 596, 14, used / cap, used >= cap ? C.amber : lineColor(line));
  if (items.length === 0) ui.text(t("fieldUi.spEmpty"), 36, 580, { size: 15, color: C.dim });
  items.slice(0, 3).forEach(([id, n], i) => {
    const x = 36 + i * 200;
    ui.itemIcon(id, x, 562, 26);
    ui.text(`${ITEMS[id].short} · ${n}`, x + 34, 581, { size: 15, bold: true });
  });
}

/** A rail pillar (E): what it is for. */
export function pillarPanel(c: HoloContext) {
  label(c.ui, t("fieldUi.spPillar"), 36, 250);
  c.ui.wrap(t("fieldUi.spPillarText"), 36, 290, 596, 24, { size: 17 });
}

/** A click on the panel as the message for the server, or null. */
export function stationClick(
  id: string,
  station: number,
  c?: HoloContext,
): Extract<TrainClientMsg, { t: "train" }> | null {
  const [, op, value] = id.split(":");
  if (op === "fleet" && c) {
    c.sel.fleet = c.sel.fleet === station ? undefined : station;
    return null;
  }
  if (op === "atlas" && c) {
    c.sel.fleet = undefined;
    c.sel.atlas = c.sel.atlas === station ? undefined : station;
    return null;
  }
  const action = actions.find((a) => a === op);
  if (action) return { t: "train", id: station, op: action };
  if (op === "mode" && (value === "load" || value === "unload")) return { t: "train", id: station, op, mode: value };
  if (op === "line") return { t: "train", id: station, op, line: Number(value) };
  if (op === "deploy" || op === "retire" || op === "tanker") return { t: "train", id: station, op };
  return null;
}

/** The station's line in the header: mode, line and what its train is doing, in its tone. */
export function stationHeader(m: MachineState): [string, string] {
  const [tone, text] = stationStatusText(stationStatus(m));
  const mode = t(m.trainMode === "unload" ? "fieldUi.spUnload" : "fieldUi.spLoad");
  return [`${mode} · L${m.trainLine ?? 1} · ${text}`, TONE[tone]];
}
