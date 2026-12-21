import type { FluidKind } from "../../shared/fluids/kinds";
import { type Contract, contract, PETRO_STEP, projects } from "../../shared/industry/contracts";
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
/** The litres, energy and clog time of the minute under way (petrochemical projects), as saved. */
function minute(r: Partial<Progress>, c: Contract): Partial<Progress> {
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);
  const wet: NonNullable<Progress["wet"]> = {};
  for (const kind of Object.keys(c.wet ?? {}) as FluidKind[]) if (num(r.wet?.[kind])) wet[kind] = num(r.wet?.[kind]);
  return {
    ...(Object.keys(wet).length ? { wet } : {}),
    ...(c.burnKW && num(r.burned) ? { burned: num(r.burned) } : {}),
    ...(c.clean && num(r.blocked) ? { blocked: Math.min(60, num(r.blocked)) } : {}),
  };
}
/** `version`: the save's; before v25 the list had no petrochemical project, so later steps move one place on. */
export function restore(raw: unknown, version = 26): Progress {
  if (!raw || typeof raw !== "object") return fresh();
  const r = raw as Partial<Progress>;
  const saved = count(r.step, 1e9);
  const petro = version < 25 && saved >= PETRO_STEP ? saved + 1 : saved;
  const step =
      version < 26 &&
      (petro > 4 ||
        (petro === 4 && (r.active || r.certified || r.rail || r.drone || Object.keys(r.cargo ?? {}).length)))
        ? petro + 1
        : petro,
    classic =
      step >= projects.length &&
      r.integrated === undefined &&
      !!(
        r.classic ||
        r.active ||
        r.certified ||
        r.supply ||
        r.rail ||
        r.drone ||
        Object.keys(r.cargo ?? {}).length ||
        Object.keys(r.orbit ?? {}).length
      ),
    c = contract(step, classic);
  const active = r.active === true;
  const certified = r.certified === true && r.streak === c.minutes;
  const measuring = active && !certified;
  return {
    step,
    active,
    ...(classic ? { classic: true } : {}),
    ...(typeof r.integrated === "boolean" ? { integrated: r.integrated } : {}),
    ...(r.opened === true ? { opened: true } : {}),
    ...(measuring &&
    c.specialty &&
    typeof r.service === "number" &&
    r.service > 0 &&
    r.service < 60 &&
    r.service <= (r.elapsed ?? 0)
      ? { service: r.service }
      : {}),
    certified,
    supply: count(r.supply, c.minutes),
    revision: count(r.revision, Number.MAX_SAFE_INTEGER - 1),
    streak: certified ? c.minutes : measuring ? count(r.streak, c.minutes - 1) : 0,
    parallel:
      measuring && typeof r.parallel === "number" && r.parallel > 0 && r.parallel < 60 && r.parallel <= (r.elapsed ?? 0)
        ? r.parallel
        : 0,
    elapsed: active && typeof r.elapsed === "number" && r.elapsed >= 0 && r.elapsed < 60 ? r.elapsed : 0,
    road: count(r.road, c.road ?? 0),
    rail: count(r.rail, c.rail),
    drone: count(r.drone, c.drone),
    cargo: clean(r.cargo, c.cargo),
    orbit: clean(r.orbit, c.orbit),
    batch: measuring ? clean(r.batch, c.rate, false) : {},
    ...(measuring ? minute(r, c) : {}),
  };
}
