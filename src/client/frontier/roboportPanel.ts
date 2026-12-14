import { ITEMS, type ItemId, isItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { botsOf, type Requests, ROBOTS, storagesOf, towerCluster } from "../../shared/robots/robots";
import { C } from "../holo/HoloUI";
import { label } from "../holo/pages/chrome";
import type { HoloAction, HoloContext } from "../holo/pages/context";
import { units } from "../holo/pages/machine/common";
import { frontier } from "./frontierState";

/** What a new request asks for, and what − / + change it by. */
const ASK = 50;
const STEP = 10;

/** What the storages of a tower's zone hold, most first. */
function zoneStock(c: HoloContext, m: MachineState) {
  const all = [...c.machines()];
  const cluster = towerCluster(all, m);
  const storages = storagesOf(all, cluster, m);
  const stock = new Map<ItemId, number>();
  for (const s of storages)
    for (const [item, n] of Object.entries(s.items) as [ItemId, number][]) stock.set(item, (stock.get(item) ?? 0) + n);
  return { towers: cluster.length, storages: storages.length, stock: [...stock].sort((a, b) => b[1] - a[1]) };
}

/**
 * Roboport, left column: its mini-drones (load and unload), its zone and buffer, the jobs under way (each can be
 * called off) and the player's personal logistics: "keep me this many", served by the bots from the zone's storages.
 */
export function roboportPanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  const cap = MACHINES.roboport.capacity;
  const bots = botsOf(m);
  const have = c.inventory.constructor_bot ?? 0;
  label(ui, t("plantMore.botsLabel", { n: bots, cap }), 36, 240);
  ui.bar(36, 254, 296, 14, bots / cap, bots ? C.cyan : C.amber);
  ui.button(
    "rb:add",
    t("plantMore.load", { n: have }),
    346,
    240,
    140,
    34,
    have > 0 && bots < cap,
    ITEMS.constructor_bot.color,
    16,
  );
  ui.button("rb:remove", t("plantMore.unload"), 492, 240, 140, 34, bots > 0, C.amber, 16);
  const zone = zoneStock(c, m);
  const zoneVars = { r: ROBOTS.RANGE, n: zone.storages, towers: zone.towers, kw: MACHINES.roboport.drawKW };
  const text = t(zone.towers > 1 ? "plantMore.zoneLinked" : "plantMore.zone", zoneVars);
  ui.text(text, 36, 296, { size: 15, color: zone.storages ? C.dim : C.amber });
  const buffer = units(m.items);
  if (buffer > 0)
    ui.button("rb:collect", t("plantMore.collectBuffer", { n: buffer }), 432, 282, 200, 28, true, C.ok, 14);
  const jobs = frontier.jobs;
  label(ui, t("plantMore.jobsLabel", { n: jobs.length, max: ROBOTS.JOB_MAX }), 36, 330);
  if (!jobs.length)
    ui.text(t("plantMore.noJobs"), 36, 360, {
      ...{ size: 15, color: C.dim, maxW: 596 },
    });
  jobs.slice(0, 3).forEach((j, i) => {
    const y = 344 + i * 36;
    const done = j.done.length + j.failed.length;
    const mode = t(j.mode === "dismantle" ? "plantMore.modeDismantle" : "plantMore.modeBuild");
    ui.text(`${mode} · ${j.name} · ${j.by}`, 36, y + 12, { size: 15, bold: true, maxW: 330 });
    ui.bar(36, y + 22, 330, 6, done / Math.max(1, j.pieces.length), j.failed.length ? C.amber : C.ok);
    ui.text(`${done} / ${j.pieces.length}`, 440, y + 16, { size: 16, bold: true, align: "right" });
    ui.button(`rb:cancel:${j.id}`, t("plantMore.cancel"), 452, y, 180, 30, true, C.bad, 14);
  });
  const asks = frontier.requests;
  label(ui, t("plantMore.logistics", { n: asks.length, max: ROBOTS.REQUEST_MAX }), 36, 470);
  asks.forEach(([item, n], i) => {
    const x = 36 + (i % 2) * 303;
    const y = 484 + Math.floor(i / 2) * 34;
    ui.itemIcon(item, x, y + 2, 26);
    ui.text(`${ITEMS[item].short} · ${n}`, x + 34, y + 16, { size: 15, bold: true, maxW: 130 });
    ui.button(`rq:dec:${item}`, "−", x + 172, y, 34, 28, true, C.cyan, 16);
    ui.button(`rq:inc:${item}`, "+", x + 210, y, 34, 28, n < ROBOTS.REQUEST_CAP, C.cyan, 16);
    ui.button(`rq:del:${item}`, "✕", x + 252, y, 34, 28, true, C.bad, 14);
  });
  if (!asks.length) ui.text(t("plantMore.noRequests"), 36, 502, { size: 15, color: C.dim });
  label(ui, t("plantMore.askZone"), 36, 600);
  const free = asks.length < ROBOTS.REQUEST_MAX;
  const offer = zone.stock.filter(([item]) => !asks.some(([k]) => k === item)).slice(0, 12);
  offer.forEach(([item, n], i) => {
    const x = 36 + i * 50;
    const hot = ui.region(`rq:add:${item}`, x, 612, 44, 44) && free;
    ui.fill(x, 612, 44, 44, hot ? "#185a68" : "rgba(84,200,233,.08)");
    ui.itemIcon(item, x + 6, 614, 32, !free);
    ui.text(n > 999 ? `${Math.floor(n / 1000)}k` : String(n), x + 42, 650, { size: 11, bold: true, align: "right" });
  });
  if (!offer.length) ui.text(t("plantMore.zoneEmpty"), 36, 634, { size: 15, color: C.amber });
}

/** A click on the roboport's page (undefined: not one of its controls). */
export function roboportClick(id: string, m: number): HoloAction | undefined {
  const [kind, op = "", arg = ""] = id.split(":");
  if (kind === "rb") {
    if (op === "cancel") return { t: "robot_cancel", id: Number(arg) };
    return op === "add" || op === "remove" || op === "collect" ? { t: "robot_bots", id: m, op } : undefined;
  }
  if (kind !== "rq" || !isItemId(arg)) return undefined;
  const now = frontier.requests;
  const had = now.find(([k]) => k === arg)?.[1] ?? 0;
  const amount = op === "add" ? ASK : op === "inc" ? had + STEP : op === "dec" ? had - STEP : 0;
  const list: Requests = now.filter(([k]) => k !== arg);
  if (amount > 0) list.push([arg, Math.min(ROBOTS.REQUEST_CAP, amount)]);
  if (op === "add" && now.length >= ROBOTS.REQUEST_MAX) return null;
  return { t: "robot_requests", list };
}
