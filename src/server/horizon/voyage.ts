import { ITEMS, isItemId } from "../../shared/data/items";
import { capacity, freshUmbra, inCore, TRIP, tripCost, UMBRA_COST, units, YARD } from "../../shared/horizon/deep";
import type { HorizonCommand } from "../../shared/horizon/model";
import { windowAt } from "../../shared/horizon/sim";
import { t } from "../../shared/i18n/t";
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
    if (u.at !== "deep") return t("deepOps.umbraNeeds", { fuel: cost.fuel, coolant: cost.coolant });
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
    if (a.zone !== "deep" && !(a.zone === "umbra" && u?.at === "deep" && !u.left)) return t("deepOps.onlyDeep");
    home(a);
    h.ledger.rescues++;
    return;
  }
  if (m.op === "yard" || m.op === "umbra") {
    if (a.zone !== "station" && !free) return t("deepOps.yardStation");
    if (!h.route && !free) return t("deepOps.setRoute");
    const bill = m.op === "yard" ? YARD[h.yard]?.cost : UMBRA_COST;
    if (m.op === "yard" ? !bill : h.yard < YARD.length || u)
      return m.op === "yard" ? t("deepOps.yardDone") : u ? t("deepOps.umbraExists") : t("deepOps.finishYard");
    if (!free && !fits(o.stock, bill!)) return t("deepOps.noStockOrbital");
    if (!free) pay(o.stock, bill!);
    if (m.op === "yard") h.yard++;
    else h.umbra = { ...freshUmbra(), ...(free ? { fuel: TRIP.TANK, coolant: TRIP.TANK } : {}) };
    return;
  }
  if (!u) return t("deepOps.noUmbra");
  if (u.left) return t("deepOps.inTransit");
  if (m.op === "recall") {
    if (seated(c).length) return t("deepOps.crewAboard");
    if (!here || here === u.at || a.zone === "umbra") return t("deepOps.atDock");
    if (!h.route && !free) return t("deepOps.noRoute");
    return leg(c);
  }
  if (here !== u.at) return t("deepOps.notDock");
  if (m.op === "board") {
    if (a.zone === "umbra") return t("deepOps.alreadyAboard");
    if (a.zone === "deep" && !inCore(a.x, a.z)) return t("deepOps.backToCore");
    const seat = [0, 1, 2, 3].find((i) => !seated(c).some((q) => q.seat === i));
    if (seat === undefined) return t("deepOps.seats", { n: TRIP.SEATS });
    Object.assign(a, pilot(), { zone: "umbra", seat });
    return;
  }
  if (m.op === "leave") {
    if (a.zone !== "umbra") return t("deepOps.notAboard");
    if (u.at === "yard") home(a);
    else Object.assign(a, pilot(), { zone: "deep", z: 10, boots: true });
    return;
  }
  if (m.op === "depart") {
    if (a.zone !== "umbra") return t("deepOps.boardFirst");
    if (!h.route && !free) return t("deepOps.noRoute");
    return leg(c);
  }
  const local = u.at === "yard" ? o.stock : h.store;
  if (m.op === "tank") {
    const f = Math.min(TRIP.TANK - u.fuel, free ? TRIP.TANK : (local.antimatter ?? 0));
    const k = Math.min(TRIP.TANK - u.coolant, free ? TRIP.TANK : (local.coolant ?? 0));
    if (f <= 0 && k <= 0) return t("deepOps.nothingToTank");
    if (!free) {
      if (f > 0) local.antimatter = (local.antimatter ?? 0) - f;
      if (k > 0) local.coolant = (local.coolant ?? 0) - k;
    }
    u.fuel += Math.max(0, f);
    u.coolant += Math.max(0, k);
    return;
  }
  if (m.op !== "load") return t("deepOps.unknownOp");
  const item = m.item;
  if (!isItemId(item)) return t("deepOps.pickItem");
  const want = Number.isInteger(m.index) ? Math.min(TRIP.HOLD, Math.max(1, m.index as number)) : 50;
  const [from, to] = m.down ? [u.hold, local] : [local, u.hold];
  const room = !m.down
    ? TRIP.HOLD - units(u.hold)
    : u.at === "yard"
      ? 9999 - (local[item] ?? 0)
      : capacity(h.base) - units(h.store);
  const n = Math.min(want, from[item] ?? 0, room);
  if (n <= 0) return t("deepOps.noneOrNoRoom", { name: ITEMS[item].short });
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
