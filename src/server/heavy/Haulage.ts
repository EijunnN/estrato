import { roadLength, storeSize } from "../../shared/freight/config";
import { distance, type Service, speed, units } from "../../shared/freight/fleet";
import type { MachineState } from "../../shared/net/protocol";
import { network } from "../freight/nodes";
import type { BuildDeps } from "../machines/buildDeps";
import { total } from "../machines/consumers";
import type { MachineSim } from "../machines/MachineSim";
import { burnerFuels } from "../petro/burner";
import { depositOre } from "../state/DepositLedger";
import type { Tankers } from "../trains/tankers";
import { shift } from "../trains/trainDock";
import { Orders } from "./Orders";

export class Haulage {
  readonly orders: Orders;
  private sync = 0;
  constructor(
    private sim: MachineSim,
    private d: BuildDeps,
    private tanks: Tankers,
  ) {
    this.orders = new Orders(sim, d);
  }
  tick(dt: number) {
    this.orders.record(dt);
    this.sync -= dt;
    for (const a of network(this.sim).stations) {
      const f = a.freight;
      if (f?.cooldown) {
        const old = Math.ceil(f.cooldown);
        f.cooldown = Math.max(0, f.cooldown - dt);
        if (old !== Math.ceil(f.cooldown)) this.sim.touch(a.id);
      }
      if (f?.service) this.run(a, f.service, dt);
      if (a.road?.tank) this.truck(a, dt);
    }
    if (this.sync <= 0) this.sync = 0.25;
  }
  private truck(a: MachineState, dt: number) {
    const r = a.road!,
      tank = r.tank!,
      b = this.sim.all.get(r.to);
    if (!b) return;
    if (!r.returning && !r.progress) {
      if (!a.powered || !b.powered) return;
      const moved = this.tanks.transfer({ tank }, a, "load", dt, 1200);
      if (moved && this.sync <= 0) this.sim.touch(a.id);
      if (moved || !tank.litres) return;
    }
    r.progress = Math.min(1, r.progress + (10 * dt) / roadLength(a, b));
    if (this.sync <= 0) this.sim.touch(a.id);
    if (r.progress < 1) return;
    if (!r.returning) {
      if (!b.powered) return;
      const before = tank.litres;
      this.tanks.transfer({ tank }, b, "unload", dt);
      r.delivered += before - tank.litres;
      if (tank.litres > 1e-8) return;
      tank.litres = 0;
      tank.fluid = null;
    }
    r.progress = 0;
    r.returning = !r.returning;
    this.sim.touch(a.id);
  }
  private run(a: MachineState, s: Service, dt: number) {
    const dig = s.kind === "dig",
      b = dig ? a : this.sim.all.get(s.target);
    if (!b) return;
    const touch = () => this.sim.touch(a.id);
    if (!s.progress && !s.returning && !total(s.cargo)) {
      if (s.paused || !a.powered || !b.powered) return;
      if (dig ? total(a.items) >= storeSize(a) : !total(a.items)) return;
      if ((s.charge ?? 0) < 1) {
        const pump = network(this.sim).pumps.find(
          (p) =>
            p.powered && !p.standby && distance(a, p) <= 18 && burnerFuels(p).some((k) => (p.fluids?.[k] ?? 0) >= 1),
        );
        const fuel = pump && burnerFuels(pump).find((k) => (pump.fluids?.[k] ?? 0) >= 1);
        if (pump?.fluids && fuel) {
          pump.fluids[fuel] = pump.fluids[fuel]! - 1;
          this.sim.touch(pump.id);
          s.charge = 1;
        } else s.charge = Math.min(1, (s.charge ?? 0) + dt / (4 + s.length / 80));
        if (this.sync <= 0) touch();
        if (s.charge < 1) return;
      }
      s.charge = 0;
      if (!dig && !shift(a.items, s.cargo, units[s.kind].capacity)) return;
      touch();
    }
    if (s.progress < 1) {
      s.progress = Math.min(1, s.progress + (dt * speed(s)) / s.length);
      if (this.sync <= 0) touch();
      if (s.progress < 1) return;
    }
    if (dig && !s.returning) {
      const ore = depositOre(this.d.world, s.target);
      if (!ore) return;
      s.delay += dt;
      if (s.delay >= 0.5) {
        s.delay -= 0.5;
        s.cargo[ore] = (s.cargo[ore] ?? 0) + 1;
        touch();
      }
      if (!s.paused && total(s.cargo) < units.dig.capacity) return;
    } else if (dig || !s.returning) {
      if (!b.powered) return;
      const n = shift(s.cargo, b.items, Math.max(0, storeSize(b) - total(b.items)));
      if (n) {
        s.delivered += n;
        if (!dig) this.sim.industry.haul(s.kind === "record" ? "road" : "drone", a, b, n);
        this.sim.touch(b.id);
        touch();
      }
      if (total(s.cargo)) return;
    }
    s.returning = !s.returning;
    s.progress = 0;
    touch();
  }
}
