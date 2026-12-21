import { expect, test } from "bun:test";
import { ALL_PHASES } from "../../../src/shared/campaign/phases";
import { ITEMS, type ItemId } from "../../../src/shared/data/items";
import { MACHINES } from "../../../src/shared/data/machines";
import { TECH_BY_ID, TECHS, type TechId } from "../../../src/shared/data/tech";
import { FLUID_KINDS } from "../../../src/shared/fluids/kinds";
import { projects } from "../../../src/shared/industry/contracts";
import { type Product, plan } from "../../../src/shared/operator/chain";

test("motor target aggregates shared inputs before rounding machines", () => {
  const { steps, loop } = plan("motor", 120);
  expect(loop).toBe(false);
  expect(steps[0].units).toBe(8);
  const ferrite = steps.find((s) => s.product === "ferrite_ingot")!;
  expect(ferrite.need).toBeCloseTo(560);
  expect(ferrite.units).toBe(19);
  expect(ferrite.parents.length).toBeGreaterThan(1);
  expect(steps.filter((s) => s.machine === "assembler").reduce((n, s) => n + s.units, 0)).toBe(48);
  expect(steps.find((s) => s.product === "lubricant")?.need).toBeCloseTo(120);
});
test("steam target includes full-load water, coal energy and auxiliary power", () => {
  const { steps, kw } = plan("turbine", 1440);
  expect(steps[0].units).toBe(2);
  expect(steps.find((s) => s.product === "water")).toMatchObject({ units: 1, need: 120 });
  expect(steps.find((s) => s.product === "coal")?.need).toBeCloseTo(0.36);
  expect(kw).toBe(MACHINES.pump.drawKW + MACHINES.extractor.drawKW);
});
test("all phases and certifications have reachable production routes including orbit", () => {
  for (const phase of ALL_PHASES) {
    for (const [key, n] of Object.entries(phase.cargo)) {
      const root = plan(key as ItemId, n / 10).steps[0];
      expect(root.rate).toBeGreaterThan(0);
      if (phase.n === 8) expect(root.module).toBeDefined();
    }
  }
  for (const p of projects)
    for (const [id, n] of Object.entries({ ...p.rate, ...p.wet })) {
      const step = plan(id as Product, n).steps[0];
      expect(step.machine).toBeDefined();
      expect(step.units * step.rate).toBeGreaterThanOrEqual(n - 1e-8);
    }
});
test("whole catalog including both fluid and solid branches has finite plans and no recursion", () => {
  for (const p of [...(Object.keys(ITEMS) as ItemId[]), ...FLUID_KINDS]) {
    const { steps, kw, loop } = plan(p, 60);
    expect(loop).toBe(false);
    expect(Number.isFinite(kw)).toBe(true);
    expect(steps.every((s) => Number.isFinite(s.need) && s.need > 0)).toBe(true);
    expect(new Set(steps.map((s) => s.product)).size).toBe(steps.length);
  }
});
test("research prerequisites can always be traversed to the beginning", () => {
  function walk(id: TechId, seen = new Set<TechId>()) {
    if (seen.has(id)) throw Error(id);
    for (const dep of TECH_BY_ID[id].requires) walk(dep, new Set([...seen, id]));
  }
  for (const t of TECHS) walk(t.id);
});
