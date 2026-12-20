import type { ItemId } from "../../shared/data/items";
import { destinations } from "../../shared/freight/config";
import { distance, type Order, type Point, pathLength, units } from "../../shared/freight/fleet";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import type { BuildDeps } from "../machines/buildDeps";
import { total } from "../machines/consumers";
import type { MachineSim } from "../machines/MachineSim";
import type { ServerPlayer } from "../state/players";
import { passable } from "./terrain";

type Log = { from: number; path: Point[]; age: number };
export class Orders {
  readonly logs = new Map<ServerPlayer, Log>();
  constructor(
    private sim: MachineSim,
    private d: BuildDeps,
  ) {}
  record(dt: number) {
    for (const [p, l] of this.logs) {
      l.age += dt;
      if (l.age > 600 || l.path.length > 150 || p.hp <= 0) {
        this.logs.delete(p);
        continue;
      }
      if (distance(l.path.at(-1)!, p.state) >= 7) l.path.push({ x: p.state.x, z: p.state.z });
    }
  }
  act(op: Order, m: MachineState, p: ServerPlayer) {
    const d = this.d,
      all = this.sim.all;
    const fail = (reason = t("industry.atlasChoosestop")) => {
      d.send(p, { t: "railed", ok: false, reason });
      return false;
    };
    const exchange = (bill: [ItemId, number][], back = false) => {
      if (back ? !d.fits(p, bill) : bill.some(([k, n]) => (p.inventory[k] ?? 0) < n))
        return fail(t(back ? "industry.atlasFullstore" : "industry.atlasMaterials"));
      for (const [k, n] of bill)
        if (back) d.give(p, k, n);
        else p.inventory[k] = p.inventory[k]! - n;
      d.syncInventory(p);
      return true;
    };
    m.freight ??= {};
    const f = m.freight,
      s = f.service;
    if (op === "interval") {
      f.interval = f.interval === 30 ? 60 : f.interval === 60 ? 0 : 30;
      f.cooldown = 0;
    } else if (op === "schedule") {
      const stops = f.stops ?? [];
      if (!f.route) delete f.stops;
      else if (!destinations(m, all.values()).some((b) => b.id === f.route)) return fail();
      else if (stops.includes(f.route)) f.stops = stops.filter((id) => id !== f.route);
      else if (stops.length < 6) f.stops = [...stops, f.route];
      else return fail(t("industry.fullSchedule"));
    } else if (op === "tankTruck") {
      const r = m.road;
      if (!r || total(r.cargo) || r.tank?.litres || (!r.returning && r.progress > 0))
        return fail(t("industry.atlasLoadedtruck"));
      if (!exchange([["tank_wagon", 1]], !!r.tank)) return false;
      if (r.tank) delete r.tank;
      else r.tank = { fluid: null, litres: 0 };
      r.delivered = 0;
    } else if (op === "recover") {
      if (!s || total(s.cargo)) return fail(t("industry.atlasLoadedtruck"));
      const bill: [ItemId, number][] = [...units[s.kind].bill];
      if (s.boost) bill.push(["antigrav_core", 1]);
      if (!exchange(bill, true)) return false;
      delete f.service;
    } else if (op === "boost" || op === "pauseFleet") {
      if (!s) return fail();
      if (op === "pauseFleet") s.paused = !s.paused;
      else {
        if (s.kind === "record" || !exchange([["antigrav_core", 1]], !!s.boost)) return false;
        s.boost = !s.boost;
      }
    } else {
      const log = this.logs.get(p);
      if (op === "record" && !log) {
        if (s || m.trainMode !== "load") return fail();
        this.logs.set(p, { from: m.id, path: [{ x: m.x, z: m.z }], age: 0 });
        d.send(p, { t: "railed", ok: true, reason: t("industry.traceStart") });
        return false;
      }
      let a = m,
        target: (Point & { id: number }) | undefined,
        path: Point[] = [];
      if (op === "record" && log) {
        this.logs.delete(p);
        const origin = all.get(log.from);
        if (!origin || origin === m) return fail(t("industry.traceEnd"));
        a = origin;
        target = m;
        path = log.path;
      } else if (op === "dig") {
        target = d.world
          .depositsNear(m.x, m.z, units.dig.range)
          .filter((n) => distance(m, n) > 12)
          .sort((a, b) => distance(m, a) - distance(m, b))[0];
        if (!target) return fail(t("industry.noSeam"));
      } else target = all.get(f.route ?? -1);
      if (a.freight?.service || !target || a.trainMode !== "load") return fail();
      if (op !== "dig" && !destinations(a, all.values()).includes(all.get(target.id)!)) return fail();
      if (!path.length) path.push({ x: a.x, z: a.z });
      path.push({ x: target.x, z: target.z });
      const length = pathLength(path);
      if (length < 12 || length > units[op].range) return fail(t("industry.outOfRange"));
      if (op === "record" && !passable(path, a.id, target.id, this.sim, d)) return fail(t("industry.atlasBlocked"));
      if (!exchange(units[op].bill)) return false;
      a.freight = {
        ...a.freight,
        service: {
          kind: op,
          target: target.id,
          length,
          path,
          cargo: {},
          delivered: 0,
          progress: 0,
          returning: false,
          delay: 0,
        },
      };
      this.sim.touch(a.id);
      if (op === "record") d.send(p, { t: "railed", ok: true, reason: t("industry.traceDone") });
    }
    return true;
  }
}
