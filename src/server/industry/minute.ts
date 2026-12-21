import { type Contract, minuteMet, PARALLEL_SECONDS } from "../../shared/industry/contracts";
import type { Progress, Report } from "../../shared/industry/state";
import type { Inventory } from "../../shared/net/protocol";
import { entries } from "../../shared/vehicles/rover";

const filled = (bill: Inventory, got: Inventory) => entries(bill).every(([item, n]) => (got[item] ?? 0) >= n);
export type Log = Pick<Report, "last" | "lastParallel" | "lastMinute" | "lastService" | "blockedBy">;
export function advance(p: Progress, c: Contract, log: Log, running: number, dt: number) {
  const orbital = entries(c.orbit);
  const pending = orbital.length > 0 && p.supply < c.minutes;
  if (!p.certified || pending) {
    if (!p.certified && running >= c.machines) p.parallel += dt;
    p.elapsed += dt;
    if (p.elapsed >= 60 - 1e-8) {
      if (pending && orbital.every(([id, n]) => (p.orbit[id] ?? 0) >= Math.ceil((n * (p.supply + 1)) / c.minutes)))
        p.supply++;
      if (!p.certified) {
        log.last = p.batch;
        log.lastMinute = { wet: p.wet, burned: p.burned, blocked: p.blocked };
        log.lastParallel = p.parallel;
        const met = p.parallel >= PARALLEL_SECONDS - 1e-8 && filled(c.rate, p.batch) && minuteMet(c, p);
        log.lastService = p.service;
        const supported = !p.integrated || !c.specialty || (p.service ?? 0) >= PARALLEL_SECONDS - 1e-8;
        if (met && supported && p.integrated) p.opened = true;
        p.streak = met && supported ? p.streak + 1 : 0;
        p.certified = p.streak >= c.minutes;
      }
      Object.assign(p, { service: undefined, wet: undefined, burned: undefined, blocked: undefined });
      p.batch = {};
      p.parallel = 0;
      p.elapsed = Math.max(0, p.elapsed - 60);
    }
  }
  return (
    (!orbital.length || p.supply >= c.minutes) &&
    p.certified &&
    p.road >= (c.road ?? 0) &&
    p.rail >= c.rail &&
    p.drone >= c.drone &&
    filled(c.orbit, p.orbit) &&
    filled(c.cargo, p.cargo)
  );
}
