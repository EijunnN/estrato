import { ITEMS, type ItemId } from "../../shared/data/items";
import { FLUIDS, type FluidKind } from "../../shared/fluids/kinds";
import { t } from "../../shared/i18n/t";
import {
  CLOG_SECONDS,
  type Contract,
  contract,
  distance,
  MIN_SUPPLY,
  type Minute,
  minuteMet,
  PARALLEL_SECONDS,
} from "../../shared/industry/contracts";
import { lines } from "../../shared/industry/lines";
import type { Report } from "../../shared/industry/state";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import { entries } from "../../shared/vehicles/rover";

function row(label: string, n: number, total: number) {
  return `<div class="quota"><span>${label}</span><b>${n} / ${total}</b><i style="width:${Math.min(100, (n * 100) / total)}%"></i></div>`;
}
function list(bill: Inventory, got: Inventory) {
  return entries(bill)
    .map(([id, n]) => row(ITEMS[id].name, got[id] ?? 0, n))
    .join("");
}
/** What a petrochemical project measures besides parts: litres of each fluid, power from its fuels, clogged time. */
function wet(c: Contract, m: Minute, done: boolean) {
  const fluids = Object.entries(c.wet ?? {}).map(([kind, n]) =>
    row(`${FLUIDS[kind as FluidKind].name} (L)`, done ? n : Math.floor(m.wet?.[kind as FluidKind] ?? 0), n),
  );
  const kw = c.burnKW ? row(t("petro.indPower"), done ? c.burnKW : Math.floor((m.burned ?? 0) / 60), c.burnKW) : "";
  const clog = c.clean ? row(t("petro.indClog"), Math.floor(m.blocked ?? 0), CLOG_SECONDS) : "";
  return fluids.join("") + kw + clog;
}
export function order(r: Report) {
  const c = contract(r.step, r.classic);
  const rate = r.certified ? c.rate : r.batch;
  const pace = r.certified ? t("industry.certified") : `${60 - r.elapsed} s`;
  const misses = entries(c.rate)
    .filter(([id, n]) => (r.last?.[id] ?? 0) < n)
    .map(([id, n]) => `${ITEMS[id].short} −${n - (r.last?.[id] ?? 0)}`);
  if (c.specialty && r.integrated && (r.lastService ?? 0) < PARALLEL_SECONDS - 1e-8) misses.push(t("operator.service"));
  if (r.last && r.lastMinute && !minuteMet(c, r.lastMinute)) {
    const m = r.lastMinute;
    for (const [key, n] of Object.entries(c.wet ?? {})) {
      const id = key as FluidKind,
        short = n - (m.wet?.[id] ?? 0);
      if (short > 1e-6) misses.push(`${FLUIDS[id].name} −${Math.ceil(short)} L`);
    }
    const power = (c.burnKW ?? 0) * 60 - (m.burned ?? 0);
    if (power > 1e-6) misses.push(`${t("petro.indPower")} −${Math.ceil(power / 60)} kW`);
    if ((m.blocked ?? 0) > CLOG_SECONDS)
      misses.push(`${t("petro.indClog")} · ${Math.ceil((m.blocked ?? 0) * 10) / 10} s`);
  }
  if (r.lastParallel < PARALLEL_SECONDS - 1e-8)
    misses.push(`${t("industry.parallel")} −${Math.ceil(PARALLEL_SECONDS - r.lastParallel)} s`);
  const warning =
    r.last && misses.length ? `<p><strong>${t("industry.shortfall")} · ${misses.join(" / ")}</strong></p>` : "";
  const rail = c.rail
    ? row(`${t("industry.train")} ≥ ${distance.rail} m`, r.rail, c.rail) +
      row(`${t("industry.drone")} ≥ ${distance.drone} m`, r.drone, c.drone) +
      (c.road ? row(`${t("industry.truck")} ≥ ${distance.road} m`, r.road, c.road) : "")
    : "";
  const orbit = entries(c.orbit).length
    ? `<h3>${t("industry.reserve")} · ${r.supply}/${c.minutes} min</h3>
 ${list(c.orbit, r.orbit)}<p>${t("industry.orbitHelp")}</p>`
    : "";
  return `<section><h3>${t("industry.output")} / min · ${pace}</h3>
 ${list(c.rate, rate)}${wet(c, r, r.certified)}
 ${c.specialty && (r.integrated || !r.active) ? `<p>${t(`operator.${c.specialty}`)}</p>${row(t("operator.service"), r.certified ? PARALLEL_SECONDS : Math.min(PARALLEL_SECONDS, Math.floor((r.service ?? 0) + 1e-8)), PARALLEL_SECONDS)}` : ""}
 ${r.blockedBy !== undefined && ((r.blocked ?? 0) > 0 || (r.lastMinute?.blocked ?? 0) > 0) ? `<strong>${t("operator.blocked", { id: r.blockedBy })}</strong>` : ""}
 ${r.certified ? "" : row(t("industry.runningMachines"), r.running, c.machines) + row(`${t("industry.parallel")} (s)`, Math.min(PARALLEL_SECONDS, Math.floor(r.parallel + 1e-8)), PARALLEL_SECONDS)}
 <p>${t("industry.parallelHint", { n: c.machines, s: PARALLEL_SECONDS, p: Math.round(MIN_SUPPLY * 100) })}</p>
 <h3>${t("industry.streak")} · ${r.streak}/${c.minutes}</h3>
 <div class="ticks">${Array.from({ length: c.minutes }, (_, i) => `<i class="${i < r.streak ? "lit" : ""}"></i>`).join("")}</div>
 ${r.integrated ? `<p>${t("operator.runningHint")}</p>` : ""}
 ${warning}<p>${t("industry.timing")}</p>
 ${rail ? `<h3>${t("industry.haul")}</h3>${rail}` : ""}</section>
 <section><h3>${t("industry.nexus")}</h3>${list(c.cargo, r.cargo)}
 ${r.integrated && c.rail ? `<p><b>${t(r.opened || r.certified ? "operator.openHint" : "operator.reserveHint")}</b></p>` : ""}
 <p>${t("industry.priority")}</p>${orbit}</section>`;
}
export function stats(r: Report, machines: Iterable<MachineState>) {
  const plant = lines(machines, r.step);
  const target = contract(r.step, r.classic).rate;
  const ids = new Set<ItemId>();
  for (const inv of [target, r.recent.made, ...r.history]) for (const [id] of entries(inv)) ids.add(id);
  for (const id of plant.keys()) ids.add(id);
  const rows = [...ids].map((id) => {
    const values = Array.from({ length: 6 }, (_, i) => r.history[5 - i]?.[id] ?? 0);
    const goal = target[id] ?? 0,
      last = values[5] ?? 0,
      max = Math.max(...values, goal, 1);
    const bars = values.map((n) => `<i style="height:${Math.max(4, (n * 100) / max)}%" title="${n}"></i>`).join("");
    const line = plant.get(id);
    const issue = line && [...line.stops].sort((a, b) => b[1] - a[1])[0];
    const detail = line
      ? `${line.working}/${line.installed} ${t("industry.running")} · ${t("industry.capacity")} ${+line.capacity.toFixed(1)}/min${issue ? ` · ${issue[1]} × ${issue[0]}` : ""}`
      : t("industry.missing");
    return `<div class="metric"><span>${ITEMS[id].name}</span><div>${bars}</div><b>${r.recent.made[id] ?? 0}</b><b>${r.history.length ? last : "–"}</b><b>${goal || "–"}</b><strong>${goal && r.history.length && last < goal ? `−${goal - last}` : "–"}</strong><small>${detail}</small></div>`;
  });
  return `<section class="stats"><h3 class="metric">${t("industry.columns")}</h3>
 ${rows.join("")}<p>${t("industry.current")} ${entries(r.recent.sent).reduce((a, [, n]) => a + n, 0)} · ${t("industry.rail")} ${r.recent.rail} · ${t("industry.drone")} ${r.recent.drone}</p><p>${t("industry.gap")}</p></section>`;
}
