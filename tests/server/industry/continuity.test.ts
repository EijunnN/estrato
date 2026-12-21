import { expect, test } from "bun:test";
import { order } from "../../../src/client/industry/readout";
import { Industry } from "../../../src/server/industry/Industry";
import { blankMachine } from "../../../src/server/machines/consumers";
import { specialities } from "../../../src/shared/industry/continuity";
import { contract, projects, through } from "../../../src/shared/industry/contracts";
import type { MachineState } from "../../../src/shared/net/protocol";
import { entries } from "../../../src/shared/vehicles/rover";

function minute(i: Industry, dt = 60) {
  const c = i.target;
  i.running = c.machines;
  for (const [k, n] of entries(c.rate)) i.produce(k, n);
  i.burn((c.burnKW ?? 0) * 60);
  i.tick(dt, () => {});
}
const a = { x: 0, z: 0 },
  b = { x: 180, z: 0 };
test("an unrelated assembler or standby service cannot pad a new project's count", () => {
  const i = new Industry();
  i.requireProject(3);
  const m = blankMachine({ id: 1, type: "assembler", x: 0, z: 0, hue: 0, rot: 0, node: null });
  m.recipe = "circuit";
  expect(i.eligible?.(m)).toBe(true);
  m.recipe = "motor";
  expect(i.eligible?.(m)).toBe(false);
  m.recipe = "steel_beam";
  expect(i.eligible?.(m)).toBe(true);
  const old = new Industry();
  old.load({ step: 0, active: true, elapsed: 20, parallel: 18 });
  old.requireProject(3);
  expect(old.eligible).toBeUndefined();
  expect(old.save().parallel).toBe(18);
});
test("only new projects stage rail, drones, road and orbital receipts, even across a reload", () => {
  const i = new Industry();
  i.load({ step: through(7) });
  i.requireProject(8);
  i.haul("rail", a, b, 900);
  i.haul("drone", a, b, 300);
  expect(i.orbit("circuit", 180)).toBe(135);
  expect(i.orbit("circuit", 180)).toBe(0);
  expect(i.save()).toMatchObject({ rail: 675, drone: 225 });
  i.tick(60, () => {});
  expect(i.orbit("circuit", 1)).toBe(0);
  minute(i);
  expect(i.save().opened).toBe(true);
  const restored = new Industry();
  restored.load(i.save());
  restored.tick(60, () => {});
  expect(restored.save().streak).toBe(0);
  expect(restored.orbit("circuit", 47)).toBe(45);
  restored.haul("rail", a, b, 225);
  expect(restored.save().rail).toBe(900);
  const road = new Industry();
  road.load({ step: through(6) });
  road.requireProject(7);
  road.haul("road", a, b, 540);
  expect(road.save().road).toBe(405);
  minute(road);
  road.haul("road", a, b, 135);
  expect(road.save().road).toBe(540);
});
test("an old research order still completes under its five-minute terms", () => {
  const i = new Industry();
  i.load({
    step: projects.length,
    active: true,
    streak: 4,
    rail: 900,
    drone: 300,
    supply: 4,
    cargo: contract(projects.length, true).cargo,
    orbit: { circuit: 240 },
  });
  expect(i.target.specialty).toBeUndefined();
  minute(i);
  expect(i.level).toBe(projects.length + 1);
  expect(i.target.specialty).toBe("transformer");
});
test("each repeat requires a live service, cannot double-count it and resumes a partial minute", () => {
  for (const [idx, kind] of specialities.entries()) {
    const i = new Industry();
    i.load({ step: projects.length + idx });
    const start = { t: "industry", revision: 0, active: true } as const;
    expect(i.command(start, { phase: 9, completed: false }, false)).toBe(false);
    expect(i.command(start, { phase: 9, completed: true }, false)).toBe(true);
    expect(i.target.specialty).toBe(kind);
    expect(i.target.rate).not.toEqual(projects.at(-1)!.rate);
    const service = { type: kind, powered: true, working: true, logic: { ch: 1 }, signal: true } as MachineState;
    i.service([{ ...service, standby: true }], 60);
    minute(i);
    expect(i.save().streak).toBe(0);
    i.service([service, service], 23);
    minute(i, 23);
    expect(i.save().service).toBe(23);
    const r = new Industry();
    r.load(i.save());
    r.running = r.target.machines;
    r.service([service], 22);
    r.tick(37, () => {});
    expect(r.report()).toMatchObject({ streak: 1, lastService: 45 });
    expect(order(r.report())).toContain("45");
    for (let n = 1; n < r.target.minutes; n++) {
      r.service([service], 45);
      minute(r);
    }
    expect(r.save().certified).toBe(true);
  }
  expect(contract(100).machines).toBe(88);
});

test("lost petro minutes report fluid and power deficits and the blocked plant", () => {
  const i = new Industry();
  i.load({ step: 2 });
  i.requireProject(4);
  i.clog(8, 21);
  i.flow("crude", 450);
  i.burn(60 * 2400);
  i.tick(60, () => {});
  const page = order(i.report());
  expect(page).toContain("#21");
  expect(page).toContain("−150 L");
  expect(page).toContain("−600 kW");
  expect(page).toContain("8 s");
});
test("sandbox specialist quotas do not switch to legacy terms on restore", () => {
  const i = new Industry();
  i.load({ step: projects.length });
  i.command({ t: "industry", revision: 0, active: true }, { phase: 1, completed: false }, true);
  minute(i);
  const next = new Industry();
  next.load(i.save());
  expect(next.target).toEqual(i.target);
  expect(next.save().streak).toBe(1);
});
