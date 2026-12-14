import { ITEMS, type ItemId } from "../../../shared/data/items";
import { capacity, LANE, legProgress, TRIP, tripCost, UMBRA_COST, units, YARD } from "../../../shared/horizon/deep";
import type { HorizonCommand } from "../../../shared/horizon/model";
import { windowAt } from "../../../shared/horizon/sim";
import { t as tr } from "../../../shared/i18n/t";
import type { Inventory } from "../../../shared/net/protocol";
import type { Ctx, Page } from "./Console";
import { clock, meter } from "./svg";

type Order = Omit<HorizonCommand, "t">;
const short = (id: string) => ITEMS[id as ItemId]?.short ?? id;
/** A bill against a stock: each line green when covered. */
export const bill = (cost: Inventory, stock: Inventory, free = false) =>
  Object.entries(cost)
    .map(([id, n]) => {
      const have = stock[id as ItemId] ?? 0;
      return `<span class="${free || have >= (n ?? 0) ? "ok" : "bad"}">${n} ${short(id)}${free ? "" : ` <small>(${have})</small>`}</span>`;
    })
    .join("　");

/** The route between the station and the base, with the ship and the convoy where they are now. */
function chart(c: Ctx) {
  const { h } = c;
  const x = (k: number) => (60 + 400 * k).toFixed(1);
  const u = h.umbra;
  const k = u ? legProgress(u) : 0;
  const v = h.convoy;
  const kv = v ? (v.out !== !!v.back ? 1 - v.left / LANE.S : v.left / LANE.S) : 0;
  const lanes = h.lanes
    .map(
      (l, n) =>
        `<text class="hz-cap" x="260" y="${118 + n * 13}" text-anchor="middle">${l.out ? "→" : "←"} ${short(l.item)} · P${l.priority}</text>`,
    )
    .join("");
  return `<svg viewBox="0 0 520 ${Math.max(150, 124 + h.lanes.length * 13)}"><path class="hz-orbit${h.route ? " found" : ""}" d="M60 60H460"/>
<g class="hz-colony"><circle cx="60" cy="60" r="9"/><text x="60" y="88" text-anchor="middle">${tr("orbitUi.chartStation")}</text></g>
<g class="hz-slot"><circle cx="460" cy="60" r="${6 + Math.min(8, h.base.length / 3)}"/><text x="460" y="88" text-anchor="middle">${tr("orbitUi.hzTripBase", { n: h.base.length })}</text></g>
${u ? `<g class="hz-probe"><circle cx="${x(k)}" cy="60" r="5"/><text x="${x(k)}" y="44" text-anchor="middle">UMBRA${u.left ? ` · ${Math.ceil(u.left)} s` : ""}</text></g>` : ""}
${v ? `<g class="hz-probe weak"><circle cx="${x(kv)}" cy="68" r="3"/><text x="${x(kv)}" y="104" text-anchor="middle">${tr(v.back ? "orbitUi.hzTripReturned" : "orbitUi.hzTripConvoy")} · ${v.qty} ${short(v.item)}</text></g>` : ""}${lanes}</svg>`;
}

/** G8.2: the shipyard, the ship's preparation and the automatic supply lanes. `row`: the item under the cursor. */
export function tripPage(c: Ctx, row: number): Page {
  const { h, zone } = c;
  const u = h.umbra;
  const actions: [string, Order][] = [];
  let side = "";
  let rows = 0;
  const title = tr("orbitUi.hzTripTitle");
  const tip = tr("orbitUi.hzTripTip");
  if (!h.route) side = `<p>${tr("orbitUi.hzTripNoRoute")}</p>`;
  else if (!u) {
    const stage = YARD[h.yard];
    const cost = stage?.cost ?? UMBRA_COST;
    side = `<h4>${stage ? tr("orbitUi.hzTripYard", { n: h.yard + 1 }) : "ESTRATO UMBRA"}</h4><p>${stage?.name ?? tr("orbitUi.hzTripShip")}</p><p>${bill(cost, c.stock, c.free)}</p><p class="dim">${tr("orbitUi.hzTripPaid")}</p>`;
    actions.push([
      stage ? tr("orbitUi.hzTripBuild", { name: stage.name }) : tr("orbitUi.hzTripAssemble"),
      { op: stage ? "yard" : "umbra" },
    ]);
  } else {
    const w = windowAt(c.seed, c.t);
    const cost = tripCost(w.open);
    const legs = Math.floor(Math.min(u.fuel / cost.fuel, u.coolant / cost.coolant));
    const here = zone === "umbra" || (zone === "station" && u.at === "yard") || (zone === "deep" && u.at === "deep");
    const local = u.at === "yard" ? c.stock : h.store;
    const ids = [...new Set([...Object.keys(local), ...Object.keys(u.hold)])].filter(
      (id) => (local[id as ItemId] ?? 0) + (u.hold[id as ItemId] ?? 0) > 0,
    ) as ItemId[];
    rows = ids.length;
    const pick = ids[Math.min(row, ids.length - 1)];
    const aboard = c.crew.filter((q) => q.zone === "umbra").map((q) => q.name);
    const margin =
      legs >= 2
        ? `<b class="ok">${tr("orbitUi.hzTripCovered")}</b>`
        : legs === 1
          ? `<b class="bad">${tr("orbitUi.hzTripOneLeg")}</b>`
          : `<b class="bad">${tr("orbitUi.hzTripNoFuel")}</b>`;
    side =
      `<h4>${tr(u.left ? "orbitUi.hzTripMoving" : u.at === "yard" ? "orbitUi.hzTripAtYard" : "orbitUi.hzTripAtDeep")}</h4>` +
      meter(tr("orbitUi.hzTripFuel"), u.fuel / TRIP.TANK, `${u.fuel}/${TRIP.TANK}`, "amber") +
      meter(tr("orbitUi.hzTripCoolant"), u.coolant / TRIP.TANK, `${u.coolant}/${TRIP.TANK}`, "cyan") +
      meter(tr("orbitUi.hzTripHold"), units(u.hold) / TRIP.HOLD, `${units(u.hold)}/${TRIP.HOLD}`, "mint") +
      `<p>${tr("orbitUi.hzTripAboard", { n: aboard.length, max: TRIP.SEATS, who: aboard.join(", ") || tr("orbitUi.hzTripNobody") })}</p>` +
      `<p>${tr("orbitUi.hzTripLeg", { fuel: cost.fuel, coolant: cost.coolant, s: TRIP.S })}</p>` +
      `<p>${w.open ? `<span class="ok">${tr("orbitUi.hzTripWinOpen", { t: clock(w.left) })}</span>` : `<span class="bad">${tr("orbitUi.hzTripWinShut", { n: TRIP.ASSIST, t: clock(w.wait) })}</span>`}</p><p>${margin}</p>` +
      `<p class="dim">${tr("orbitUi.hzTripStock", { a: units(h.store), b: capacity(h.base), n: h.supplied })}</p>`;
    if (!u.left) {
      if (zone === "umbra")
        actions.push([tr("deepUi.kDepart"), { op: "depart" }], [tr("orbitUi.shipLeave"), { op: "leave" }]);
      else if (here) actions.push([tr("orbitUi.shipBoard"), { op: "board" }]);
      else if (zone === "station" || zone === "deep") actions.push([tr("orbitUi.hzTripCall"), { op: "recall" }]);
      if (here) {
        actions.push([tr("orbitUi.hzTripTank"), { op: "tank" }]);
        if (pick) {
          actions.push([tr("orbitUi.hzTripLoad", { item: short(pick) }), { op: "load", item: pick, index: 50 }]);
          actions.push([
            tr("orbitUi.hzTripUnload", { item: short(pick) }),
            { op: "load", item: pick, index: 50, down: true },
          ]);
        }
      }
    }
    if (pick && (zone === "station" || zone === "deep")) {
      const has = (out: boolean) => h.lanes.some((l) => l.item === pick && l.out === out);
      actions.push([
        tr(has(true) ? "orbitUi.hzTripCloseOut" : "orbitUi.hzTripOpenOut", { item: short(pick) }),
        { op: "lane", item: pick },
      ]);
      actions.push([
        tr(has(false) ? "orbitUi.hzTripCloseIn" : "orbitUi.hzTripOpenIn", { item: short(pick) }),
        { op: "lane", item: pick, down: true },
      ]);
    }
    if (zone === "deep") actions.push([tr("orbitUi.hzTripEvac"), { op: "evac" }]);
    const at = Math.min(row, ids.length - 1);
    const from = Math.max(0, Math.min(ids.length - 7, at - 3));
    const list = ids
      .slice(from, from + 7)
      .map(
        (id, n) =>
          `<div class="hz-row wide${n + from === at ? " sel" : ""}"><b>${short(id)}</b><span>${u.at === "yard" ? tr("orbitUi.hzTripRowStation", { n: local[id] ?? 0 }) : `Base ${local[id] ?? 0}`}</span><span>${tr("orbitUi.hzTripRowHold", { n: u.hold[id] ?? 0 })}</span><i></i></div>`,
      )
      .join("");
    return {
      title,
      body: `<div class="hz-cols"><div>${chart(c)}<div class="hz-list">${list}</div></div><div class="hz-side">${side}</div></div>`,
      actions,
      tip,
      rows,
    };
  }
  return {
    title,
    body: `<div class="hz-cols"><div>${chart(c)}</div><div class="hz-side">${side}</div></div>`,
    actions,
    tip,
    rows,
  };
}
