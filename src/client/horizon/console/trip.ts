import { ITEMS, type ItemId } from "../../../shared/data/items";
import { capacity, LANE, legProgress, TRIP, tripCost, UMBRA_COST, units, YARD } from "../../../shared/horizon/deep";
import type { HorizonCommand } from "../../../shared/horizon/model";
import { windowAt } from "../../../shared/horizon/sim";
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
<g class="hz-colony"><circle cx="60" cy="60" r="9"/><text x="60" y="88" text-anchor="middle">ESTACIÓN</text></g>
<g class="hz-slot"><circle cx="460" cy="60" r="${6 + Math.min(8, h.base.length / 3)}"/><text x="460" y="88" text-anchor="middle">BASE · ${h.base.length} MÓD.</text></g>
${u ? `<g class="hz-probe"><circle cx="${x(k)}" cy="60" r="5"/><text x="${x(k)}" y="44" text-anchor="middle">UMBRA${u.left ? ` · ${Math.ceil(u.left)} s` : ""}</text></g>` : ""}
${v ? `<g class="hz-probe weak"><circle cx="${x(kv)}" cy="68" r="3"/><text x="${x(kv)}" y="104" text-anchor="middle">${v.back ? "DEVUELTO" : "CONVOY"} · ${v.qty} ${short(v.item)}</text></g>` : ""}${lanes}</svg>`;
}

/** G8.2: the shipyard, the ship's preparation and the automatic supply lanes. `row`: the item under the cursor. */
export function tripPage(c: Ctx, row: number): Page {
  const { h, zone } = c;
  const u = h.umbra;
  const actions: [string, Order][] = [];
  let side = "";
  let rows = 0;
  const title = "Expedición";
  const tip = "W S · elegir material";
  if (!h.route) side = "<p>Fija antes la órbita de trabajo: completa Lente, Sondas y Correlación.</p>";
  else if (!u) {
    const stage = YARD[h.yard];
    const cost = stage?.cost ?? UMBRA_COST;
    side = `<h4>${stage ? `ASTILLERO · ETAPA ${h.yard + 1} DE 3` : "ESTRATO UMBRA"}</h4><p>${stage?.name ?? "Nave de espacio profundo: cabina, cuatro plazas, bodega de 400 uds, refrigeración y anillo estabilizador."}</p><p>${bill(cost, c.stock, c.free)}</p><p class="dim">Se paga del almacén orbital. Cada etapa queda construida y visible junto a la estación.</p>`;
    actions.push([stage ? `Construir · ${stage.name}` : "Ensamblar ESTRATO UMBRA", { op: stage ? "yard" : "umbra" }]);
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
        ? '<b class="ok">Ida y vuelta cubiertas</b>'
        : legs === 1
          ? '<b class="bad">Solo un tramo: el regreso sería remolque asistido (120 s)</b>'
          : '<b class="bad">Sin reservas para zarpar</b>';
    side =
      `<h4>UMBRA · ${u.left ? "EN TRÁNSITO" : u.at === "yard" ? "EN EL ASTILLERO" : "EN LA BASE PROFUNDA"}</h4>` +
      meter("ANTIMATERIA", u.fuel / TRIP.TANK, `${u.fuel}/${TRIP.TANK}`, "amber") +
      meter("REFRIGERANTE", u.coolant / TRIP.TANK, `${u.coolant}/${TRIP.TANK}`, "cyan") +
      meter("BODEGA", units(u.hold) / TRIP.HOLD, `${units(u.hold)}/${TRIP.HOLD}`, "mint") +
      `<p>A bordo (${aboard.length}/${TRIP.SEATS}): <b>${aboard.join(", ") || "nadie"}</b></p>` +
      `<p>Tramo: <b>${cost.fuel}</b> cápsulas y <b>${cost.coolant}</b> de refrigerante · ${TRIP.S} s de viaje</p>` +
      `<p>${w.open ? `<span class="ok">Ventana abierta ${clock(w.left)}</span>` : `<span class="bad">Fuera de ventana (+${TRIP.ASSIST} de cada): abre en ${clock(w.wait)}</span>`}</p><p>${margin}</p>` +
      `<p class="dim">Base: ${units(h.store)}/${capacity(h.base)} uds · ${h.supplied} envíos automáticos entregados</p>`;
    if (!u.left) {
      if (zone === "umbra") actions.push(["Zarpar", { op: "depart" }], ["Desembarcar", { op: "leave" }]);
      else if (here) actions.push(["Embarcar", { op: "board" }]);
      else if (zone === "station" || zone === "deep")
        actions.push(["Llamar a Umbra (sin tripulación)", { op: "recall" }]);
      if (here) {
        actions.push(["Repostar antimateria y refrigerante", { op: "tank" }]);
        if (pick) {
          actions.push([`Cargar 50 · ${short(pick)}`, { op: "load", item: pick, index: 50 }]);
          actions.push([`Descargar 50 · ${short(pick)}`, { op: "load", item: pick, index: 50, down: true }]);
        }
      }
    }
    if (pick && (zone === "station" || zone === "deep")) {
      const has = (out: boolean) => h.lanes.some((l) => l.item === pick && l.out === out);
      actions.push([
        `${has(true) ? "Cerrar" : "Abrir"} ruta estación → base · ${short(pick)}`,
        { op: "lane", item: pick },
      ]);
      actions.push([
        `${has(false) ? "Cerrar" : "Abrir"} ruta base → estación · ${short(pick)}`,
        { op: "lane", item: pick, down: true },
      ]);
    }
    if (zone === "deep") actions.push(["Regreso asistido a la estación", { op: "evac" }]);
    const at = Math.min(row, ids.length - 1);
    const from = Math.max(0, Math.min(ids.length - 7, at - 3));
    const list = ids
      .slice(from, from + 7)
      .map(
        (id, n) =>
          `<div class="hz-row wide${n + from === at ? " sel" : ""}"><b>${short(id)}</b><span>${u.at === "yard" ? "Estación" : "Base"} ${local[id] ?? 0}</span><span>Bodega ${u.hold[id] ?? 0}</span><i></i></div>`,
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
