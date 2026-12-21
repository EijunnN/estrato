// Run with bun tools/audit/progression.ts. Pure simulation, no room or save file.
import { Industry } from "../../src/server/industry/Industry";
import { ALL_PHASES } from "../../src/shared/campaign/phases";
import { ITEMS, type ItemId } from "../../src/shared/data/items";
import { MACHINES } from "../../src/shared/data/machines";
import { RECIPES } from "../../src/shared/data/recipes";
import { TECHS, TECH_BY_ID, type TechId } from "../../src/shared/data/tech";
import { bonus, contract, projects } from "../../src/shared/industry/contracts";
import { plan, type Product } from "../../src/shared/operator/chain";

const sum = (bill: Record<string, number>) => Object.values(bill).reduce((a, b) => a + b, 0);
const entries = (bill: Record<string, number>) => Object.entries(bill) as [ItemId, number][];
console.log({
  machines: Object.keys(MACHINES).length,
  items: Object.keys(ITEMS).length,
  recipes: RECIPES.length,
  tech: TECHS.length,
});
const techs = new Set<TechId>();
function track(id?: TechId) {
  if (!id || techs.has(id)) return;
  techs.add(id);
  for (const dep of TECH_BY_ID[id].requires) track(dep);
}
for (const p of ALL_PHASES) {
  const chains = entries(p.cargo).map(([k, n]) => plan(k, n / 10).steps);
  const products = new Set(chains.flat().map((s) => s.product));
  const required = projects.filter((c) => c.phase === p.n);
  for (const steps of [
    ...chains,
    ...required.flatMap((c) =>
      Object.keys({ ...c.rate, ...c.wet, ...c.cargo, ...c.orbit }).map((id) => plan(id as Product, 1).steps),
    ),
  ]) {
    for (const s of steps) {
      track(s.tech);
      if (s.module) track("orbit");
      if (s.machine) track(RECIPES.find((r) => r.output === MACHINES[s.machine!].item)?.tech);
    }
  }
  console.log(
    "phase",
    p.n,
    JSON.stringify({
      objectives: p.objectives.length,
      cargo: sum(p.cargo),
      products: products.size,
      finalMinutes: Math.max(0, ...chains.map((c) => Math.ceil(((c[0].need * 10) / c[0].rate) * 10) / 10)),
      longest: Math.max(0, ...chains.map((c) => c.length)),
      certification: required.reduce((n, c) => n + c.minutes, 0),
      deliveries: required.reduce((n, c) => n + sum(c.cargo) + sum(c.orbit), 0),
      transport: required.reduce((n, c) => n + c.rail + c.drone + (c.road ?? 0), 0),
    }),
  );
}
console.log(
  "Outside standard product routes",
  TECHS.filter((t) => !techs.has(t.id))
    .map((t) => t.id)
    .join(","),
);
// Exercise the real order ledger. Preload then replenish only after a valid minute.
// Events are synthetic. This checks acceptance rules, not physical feasibility.
const sim = new Industry();
for (const [i, c] of projects.entries()) {
  if (!sim.requireProject(c.phase)) throw Error("missing project");
  for (const [id, n] of entries(c.cargo)) for (let j = 0; j < n; j++) sim.deliver(id);
  for (const [id, n] of entries(c.orbit)) sim.orbit(id, n);
  for (const mode of ["rail", "road", "drone"] as const) sim.haul(mode, { x: 0, z: 0 }, { x: 200, z: 0 }, c[mode] ?? 0);
  let finalUnits = 0;
  for (const [id, n] of Object.entries({ ...c.rate, ...c.wet })) {
    const root = plan(id as Product, n).steps[0];
    finalUnits += root.units;
  }
  for (let m = 0; m < c.minutes; m++) {
    if (m === 1) {
      const first = sim.save();
      for (const mode of ["rail", "road", "drone"] as const) {
        const amount = c[mode] ?? 0;
        if (first[mode] !== Math.floor(amount * 0.75)) throw Error("advance freight cap");
        sim.haul(mode, { x: 0, z: 0 }, { x: 200, z: 0 }, amount - first[mode]);
      }
      for (const [id, n] of entries(c.orbit)) {
        if (first.orbit[id] !== Math.floor(n * 0.75)) throw Error("advance orbital cap");
        sim.orbit(id, n - first.orbit[id]!);
      }
    }
    for (const [id, n] of entries(c.rate)) sim.produce(id, n);
    for (const k of Object.keys(c.wet ?? {}) as (keyof NonNullable<typeof c.wet>)[]) sim.flow(k, c.wet![k]!);
    sim.burn((c.burnKW ?? 0) * 60);
    for (let second = 0; second < 60; second++) {
      sim.running = second < 45 ? c.machines : 0;
      sim.tick(1, () => {});
    }
  }
  console.log(c.name, { finalUnits, threshold: c.machines, passed: sim.level === i + 1 });
  if (sim.level !== i + 1) throw Error("ledger rules changed");
}
for (const n of [0, 1, 2, 3, 4, 10, 50]) {
  const step = projects.length - 1 + n,
    c = contract(step);
  console.log(
    "repeat",
    n,
    JSON.stringify({
      specialty: c.specialty,
      machines: c.machines,
      minutes: c.minutes,
      cargo: sum(c.cargo),
      orbit: sum(c.orbit),
      bonusAfter: bonus(step + 1),
      sameRates: JSON.stringify(c.rate) === JSON.stringify(projects.at(-1)?.rate),
    }),
  );
}
