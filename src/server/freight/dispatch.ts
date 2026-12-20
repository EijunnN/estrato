import type { ItemId } from "../../shared/data/items";
import { type Action, actions, nextStop, roadLength, storeSize } from "../../shared/freight/config";
import { t as msg } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import type { BuildDeps } from "../machines/BuildSystem";
import { total } from "../machines/consumers";
import type { MachineSim } from "../machines/MachineSim";
import type { ServerPlayer } from "../state/players";
import type { RailNet } from "../trains/RailNet";
import type { TrainSim } from "../trains/TrainSim";
import { shift } from "../trains/trainDock";
import { network } from "./nodes";
import { blockedRoad } from "./road";

type Bill = [ItemId, number][];
export function configure(
  op: Action,
  m: MachineState,
  p: ServerPlayer,
  d: BuildDeps,
  sim: MachineSim,
  trains: TrainSim,
  rails: RailNet,
) {
  if (!actions.includes(op)) return false;
  const fail = (reason: string) => {
    d.send(p, { t: "railed", ok: false, reason });
    return false;
  };
  const exchange = (back: boolean, bill: Bill) => {
    if (back && !d.fits(p, bill)) return fail(msg("industry.atlasFullstore"));
    if (!back && bill.some(([id, n]) => (p.inventory[id] ?? 0) < n)) return fail(msg("industry.atlasMaterials"));
    for (const [id, n] of bill)
      if (back) d.give(p, id, n);
      else p.inventory[id] = (p.inventory[id] ?? 0) - n;
    d.syncInventory(p);
    return true;
  };
  const cfg = { ...m.freight };
  if (op === "boxcar" || op === "twin") {
    const t = trains.standing(m.id);
    if (!t) return fail(msg("industry.atlasWaittrain"));
    if (op === "twin") {
      if (!exchange(!!t.twin, [["train", 1]])) return false;
      t.twin = !t.twin;
    } else {
      const back = (t.cars ?? 0) >= 2;
      if (back && total(t.cargo) > 300) return fail(msg("industry.atlasEmptycars"));
      if (!exchange(back, [["boxcar", back ? 2 : 1]])) return false;
      t.cars = back ? 0 : (t.cars ?? 0) + 1;
    }
    d.broadcast({ t: "trains", list: [t] });
  } else if (op === "priority") cfg.priority = !cfg.priority;
  else if (op === "dwell") {
    cfg.dwell = cfg.dwell === 15 ? 30 : cfg.dwell === 30 ? 3 : 15;
    const train = trains.standing(m.id);
    if (train) {
      train.wait = cfg.dwell;
      d.broadcast({ t: "trains", list: [train] });
    }
  } else if (op === "route") cfg.route = nextStop(m, sim.all.values());
  else if (op === "hub") {
    if (cfg.hub && total(m.items) > 600) return fail(msg("industry.atlasEmptyhub"));
    if (!exchange(!!cfg.hub, [["storage3", 1]])) return false;
    cfg.hub = !cfg.hub;
  } else if (m.road) {
    if (m.road.tank || total(m.road.cargo)) return fail(msg("industry.atlasLoadedtruck"));
    if (
      !exchange(true, [
        ["hauler", 1],
        ["concrete", m.road.cost],
      ])
    )
      return false;
    delete m.road;
  } else {
    const dest = sim.all.get(cfg.route ?? -1);
    if (
      dest?.type !== "train_station" ||
      m.trainMode !== "load" ||
      dest.trainMode !== "unload" ||
      dest.trainLine !== m.trainLine
    )
      return fail(msg("industry.atlasChoosestop"));
    const length = roadLength(m, dest);
    if (length < 24 || length > 480) return fail(msg("industry.atlasRoadrange"));
    if (blockedRoad(m, dest, sim.all, d, rails)) return fail(msg("industry.atlasBlocked"));
    const cost = Math.ceil(length / 4);
    if (
      !exchange(false, [
        ["hauler", 1],
        ["concrete", cost],
      ])
    )
      return false;
    m.road = { to: dest.id, cost, progress: 0, cargo: {}, returning: false, delivered: 0 };
  }
  m.freight = cfg;
  return true;
}
export class Dispatch {
  private sync = 0;
  tick(sim: MachineSim, dt: number) {
    this.sync -= dt;
    const receiving = new Set<number>();
    for (const m of network(sim).stations) {
      const r = m.road;
      if (m.freight?.service && m.freight.service.kind !== "dig") receiving.add(m.freight.service.target);
      if (!r) continue;
      const b = sim.all.get(r.to);
      if (!b) continue;
      receiving.add(b.id);
      if (r.tank) continue;
      const count = total(r.cargo);
      if (!r.returning && !count) {
        if (
          !m.powered ||
          !b.powered ||
          m.trainMode !== "load" ||
          b.trainMode !== "unload" ||
          !shift(m.items, r.cargo, 180)
        )
          continue;
        sim.touch(m.id);
      }
      r.progress = Math.min(1, r.progress + (dt * 12) / Math.max(1, roadLength(m, b)));
      if (this.sync <= 0) sim.touch(m.id);
      if (r.progress < 1) continue;
      if (!r.returning) {
        if (!b.powered || b.trainMode !== "unload") continue;
        const n = shift(r.cargo, b.items, storeSize(b) - total(b.items));
        if (n) {
          r.delivered += n;
          sim.industry.haul("road", m, b, n);
          sim.touch(b.id);
          sim.touch(m.id);
        }
        if (total(r.cargo)) continue;
      }
      r.progress = 0;
      r.returning = !r.returning;
      sim.touch(m.id);
    }
    for (const m of network(sim).stations)
      if (m.type === "train_station" && !!m.receivingTruck !== receiving.has(m.id)) {
        m.receivingTruck = receiving.has(m.id);
        sim.touch(m.id);
      }
    if (this.sync <= 0) this.sync = 0.35;
  }
}
