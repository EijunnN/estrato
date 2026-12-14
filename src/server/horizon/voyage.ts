import { ITEMS, isItemId } from "../../shared/data/items";
import { capacity, freshUmbra, inCore, TRIP, tripCost, UMBRA_COST, units, YARD } from "../../shared/horizon/deep";
import type { HorizonCommand } from "../../shared/horizon/model";
import { windowAt } from "../../shared/horizon/sim";
import { fits, pay } from "../../shared/orbit/catalog";
import { pilot } from "../../shared/orbit/model";
import { home } from "../orbit/motion";
import type { Ctx } from "./Horizon";

const seated = (c: Ctx) => [...c.crew.values()].filter((q) => q.zone === "umbra");
/** Start a leg to the other berth; short of fuel out at the base, the ship is towed home slowly instead. */
function leg(c: Ctx): string | undefined {
  const u = c.h.umbra!;
  const cost = tripCost(windowAt(c.seed, c.h.clock).open);
  delete u.tow;
  if (!c.free && (u.fuel < cost.fuel || u.coolant < cost.coolant)) {
    if (u.at !== "deep") return `Umbra necesita ${cost.fuel} cápsulas de antimateria y ${cost.coolant} de refrigerante`;
    u.tow = true;
  } else if (!c.free) {
    u.fuel -= cost.fuel;
    u.coolant -= cost.coolant;
  }
  u.left = u.total = TRIP.S * (u.tow ? TRIP.TOW : 1);
}

/** The shipyard, the ship and who rides it. Returns why an order was refused. */
export function voyage(c: Ctx, m: HorizonCommand): string | undefined {
  const { h, o, a, free } = c;
  const u = h.umbra;
  const here = a.zone === "station" ? "yard" : a.zone === "deep" ? "deep" : a.zone === "umbra" ? u?.at : undefined;
  if (m.op === "evac") {
    if (a.zone !== "deep" && !(a.zone === "umbra" && u?.at === "deep" && !u.left)) return "Solo desde la base profunda";
    home(a);
    h.ledger.rescues++;
    return;
  }
  if (m.op === "yard" || m.op === "umbra") {
    if (a.zone !== "station" && !free) return "El astillero se opera desde la estación";
    if (!h.route && !free) return "Fija antes la órbita de trabajo desde el observatorio";
    const bill = m.op === "yard" ? YARD[h.yard]?.cost : UMBRA_COST;
    if (m.op === "yard" ? !bill : h.yard < YARD.length || u)
      return m.op === "yard" ? "El astillero está completo" : u ? "Umbra ya existe" : "Termina antes el astillero";
    if (!free && !fits(o.stock, bill!)) return "Faltan materiales en el almacén orbital";
    if (!free) pay(o.stock, bill!);
    if (m.op === "yard") h.yard++;
    else h.umbra = { ...freshUmbra(), ...(free ? { fuel: TRIP.TANK, coolant: TRIP.TANK } : {}) };
    return;
  }
  if (!u) return "Umbra aún no existe: termina el astillero y ensámblala";
  if (u.left) return "Umbra está en tránsito";
  if (m.op === "recall") {
    if (seated(c).length) return "Hay tripulación a bordo";
    if (!here || here === u.at || a.zone === "umbra") return "Umbra ya está en tu muelle";
    if (!h.route && !free) return "Sin órbita de trabajo";
    return leg(c);
  }
  if (here !== u.at) return "Umbra no está en este muelle";
  if (m.op === "board") {
    if (a.zone === "umbra") return "Ya estás a bordo";
    if (a.zone === "deep" && !inCore(a.x, a.z)) return "Vuelve a la plataforma para embarcar";
    const seat = [0, 1, 2, 3].find((i) => !seated(c).some((q) => q.seat === i));
    if (seat === undefined) return `Umbra tiene ${TRIP.SEATS} plazas`;
    Object.assign(a, pilot(), { zone: "umbra", seat });
    return;
  }
  if (m.op === "leave") {
    if (a.zone !== "umbra") return "No estás a bordo";
    if (u.at === "yard") home(a);
    else Object.assign(a, pilot(), { zone: "deep", z: 10, boots: true });
    return;
  }
  if (m.op === "depart") {
    if (a.zone !== "umbra") return "Embarca antes de zarpar";
    if (!h.route && !free) return "Sin órbita de trabajo";
    return leg(c);
  }
  const local = u.at === "yard" ? o.stock : h.store;
  if (m.op === "tank") {
    const f = Math.min(TRIP.TANK - u.fuel, free ? TRIP.TANK : (local.antimatter ?? 0));
    const k = Math.min(TRIP.TANK - u.coolant, free ? TRIP.TANK : (local.coolant ?? 0));
    if (f <= 0 && k <= 0) return "Sin cápsulas de antimateria ni refrigerante que cargar";
    if (!free) {
      if (f > 0) local.antimatter = (local.antimatter ?? 0) - f;
      if (k > 0) local.coolant = (local.coolant ?? 0) - k;
    }
    u.fuel += Math.max(0, f);
    u.coolant += Math.max(0, k);
    return;
  }
  if (m.op !== "load") return "Orden desconocida";
  const item = m.item;
  if (!isItemId(item)) return "Selecciona material";
  const want = Number.isInteger(m.index) ? Math.min(TRIP.HOLD, Math.max(1, m.index as number)) : 50;
  const [from, to] = m.down ? [u.hold, local] : [local, u.hold];
  const room = !m.down
    ? TRIP.HOLD - units(u.hold)
    : u.at === "yard"
      ? 9999 - (local[item] ?? 0)
      : capacity(h.base) - units(h.store);
  const n = Math.min(want, from[item] ?? 0, room);
  if (n <= 0) return `Sin ${ITEMS[item].short} o sin espacio`;
  from[item] = (from[item] ?? 0) - n;
  to[item] = (to[item] ?? 0) + n;
}

/** `dt` seconds of the leg under way. True when the ship berths. */
export function sail(c: Pick<Ctx, "h">, dt: number) {
  const u = c.h.umbra;
  if (!u?.left) return false;
  u.left = Math.max(0, u.left - dt);
  if (u.left) return false;
  u.at = u.at === "yard" ? "deep" : "yard";
  u.total = 0;
  delete u.tow;
  c.h.ledger.trips++;
  return true;
}
