import { contract } from "../../shared/industry/contracts";
import { fresh, type Progress } from "../../shared/industry/state";
import type { Inventory } from "../../shared/net/protocol";
import { entries } from "../../shared/vehicles/rover";

function count(n: unknown, limit: number) {
  return typeof n === "number" && Number.isSafeInteger(n) && n > 0 ? Math.min(n, limit) : 0;
}
function clean(raw: Inventory | undefined, bill: Inventory, cap = true) {
  const bag: Inventory = {};
  for (const [item, max] of entries(bill)) {
    const n = count(raw?.[item], cap ? max : 1e9);
    if (n) bag[item] = n;
  }
  return bag;
}
export function restore(raw: unknown): Progress {
  if (!raw || typeof raw !== "object") return fresh();
  const r = raw as Partial<Progress>;
  const step = count(r.step, 1e9),
    c = contract(step);
  const active = r.active === true;
  const certified = r.certified === true && r.streak === c.minutes;
  const measuring = active && !certified;
  return {
    step,
    active,
    certified,
    supply: count(r.supply, c.minutes),
    revision: count(r.revision, Number.MAX_SAFE_INTEGER - 1),
    streak: certified ? c.minutes : measuring ? count(r.streak, c.minutes - 1) : 0,
    parallel:
      measuring && typeof r.parallel === "number" && r.parallel > 0 && r.parallel < 60 && r.parallel <= (r.elapsed ?? 0)
        ? r.parallel
        : 0,
    elapsed: active && typeof r.elapsed === "number" && r.elapsed >= 0 && r.elapsed < 60 ? r.elapsed : 0,
    rail: count(r.rail, c.rail),
    drone: count(r.drone, c.drone),
    cargo: clean(r.cargo, c.cargo),
    orbit: clean(r.orbit, c.orbit),
    batch: measuring ? clean(r.batch, c.rate, false) : {},
  };
}
