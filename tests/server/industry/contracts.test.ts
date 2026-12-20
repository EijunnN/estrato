import { expect, test } from "bun:test";
import { Industry } from "../../../src/server/industry/Industry";
import { blankMachine, runConsumer } from "../../../src/server/machines/consumers";
import { freight } from "../../../src/server/orbit/industry";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import type { FluidKind } from "../../../src/shared/fluids/kinds";
import { bonus, contract, through, unlocked } from "../../../src/shared/industry/contracts";
import { initial } from "../../../src/shared/orbit/model";
import { entries } from "../../../src/shared/vehicles/rover";
import { createRoom } from "../../support/roomHarness";

const start = { t: "industry", revision: 0, active: true } as const;
const world = { phase: 3, completed: false };
const noop = () => {};
test("industrial orders unlock after onboarding and reject stale or duplicate room commands", () => {
  const i = new Industry();
  expect(i.command(start, { ...world, phase: 2 }, false)).toBe(false);
  expect(i.command(start, world, false)).toBe(true);
  expect(i.command({ ...start, active: false }, world, false)).toBe(false);
  expect(i.deliver("polymer")).toBe(false);
  expect(i.deliver("circuit")).toBe(true);
  expect(i.command({ ...start, active: false, revision: 1 }, world, false)).toBe(false);
  expect(i.command({ ...start, active: false, revision: 1 }, world, true)).toBe(true);
  expect(i.needs("circuit")).toBe(0);
  expect(i.save().cargo.circuit).toBe(1);
  expect(unlocked(6, 9, false, false)).toBe(true);
  expect(unlocked(7, 9, false, false)).toBe(false);
  expect(unlocked(4, 9, true, false)).toBe(true);
});
test("one alternative recipe cycle counts both circuits but not stocked or delivered inventory", () => {
  const i = new Industry();
  i.command(start, world, false);
  const m = blankMachine({
    id: 1,
    type: "assembler",
    recipe: "circuit_titanium",
    x: 0,
    z: 0,
    rot: 0,
    hue: 0,
    node: null,
    input: { titanium_ingot: 1, copper_ingot: 2 },
    output: { circuit: 1 },
  });
  runConsumer(m, 1, 4, (id, n) => i.produce(id, n));
  i.deliver("circuit");
  expect(m.output.circuit).toBe(3);
  expect(i.save().batch.circuit).toBe(2);
});
test("no borrowing from prior minutes, reconnect preserves partial window and certification", () => {
  let i = new Industry();
  i.command(start, world, false);
  i.running = 6;
  i.produce("steel_beam", 48);
  i.produce("circuit", 24);
  i.tick(60, noop);
  expect(i.save().streak).toBe(1);
  i.tick(60, noop);
  expect(i.save().streak).toBe(0);
  i.produce("steel_beam", 24);
  i.tick(25, noop);
  const raw = i.save();
  i = new Industry();
  i.load(raw);
  i.running = 6;
  i.produce("circuit", 12);
  i.tick(35, noop);
  expect(i.save().streak).toBe(1);
  i.produce("steel_beam", 24);
  i.produce("circuit", 12);
  i.tick(60, noop);
  expect(i.save().certified).toBe(true);
  for (let n = 0; n < 7; n++) i.tick(60, noop);
  expect(i.report().history.length).toBe(6);
  expect(i.save().certified).toBe(true);
});
test("projects and research require actual distance, all quotas and successive supply draws", () => {
  const i = new Industry();
  for (let step = 0; step < 8; step++) {
    const c = contract(step);
    i.running = c.machines;
    expect(i.command({ ...start, revision: i.save().revision }, world, true)).toBe(true);
    for (const [id, n] of entries(c.cargo)) {
      for (let k = 0; k < n; k++) i.deliver(id);
      expect(i.deliver(id)).toBe(false);
    }
    const a = { x: 0, z: 0 };
    for (const mode of ["rail", "drone", "road"] as const) {
      i.haul(mode, a, { x: 59, z: 0 }, 500);
      expect(i.save()[mode]).toBe(0);
      i.haul(mode, a, { x: 120, z: 0 }, c[mode] ?? 0);
    }
    for (const [id, n] of entries(c.orbit)) expect(i.orbit(id, n + 4)).toBe(n);
    for (let m = 0; m < c.minutes; m++) {
      expect(i.save().step).toBe(step);
      if (entries(c.orbit).length) expect(i.save().supply).toBe(m);
      for (const [id, n] of entries(c.rate)) i.produce(id, n);
      // A petrochemical project also measures what its wells and plants pour and what its generators give.
      for (const [kind, litres] of Object.entries(c.wet ?? {})) i.flow(kind as FluidKind, litres);
      i.burn((c.burnKW ?? 0) * 60);
      i.tick(60, noop);
    }
    expect(i.save().step).toBe(step + 1);
    expect(i.speed).toBe(1 + bonus(step + 1));
  }
  expect(bonus(1000)).toBeLessThan(0.5);
});
test("automatic freight only consumes reserved units on arrival, never twice", () => {
  const i = new Industry();
  i.load({ step: through(7), active: true, orbit: { circuit: 176 } });
  const s = initial();
  s.port = { x: 0, y: 0, z: 0, pole: 1 };
  s.freight = { item: "circuit", down: false, priority: 1, store: 1, left: 2, qty: 10 };
  for (let j = 0; j < 3; j++) freight(s, new Map(), 1, noop, i);
  expect(s.stock.circuit).toBe(6);
  expect(i.save().orbit.circuit).toBe(180);
});
test("SQLite and live co-op share one order without industry fields on old saves", async () => {
  const store = new RoomStore(":memory:");
  const r = createRoom("g9", store);
  const a = r.join("Ana"),
    b = r.join("Ben");
  r.send(a, start);
  r.send(b, { ...start, active: false });
  await Bun.sleep(240);
  expect(b.last("industry")?.report.active).toBe(true);
  r.room.save();
  r.room.dispose();
  const reload = createRoom("g9", store);
  expect(reload.join("Eve").last("welcome")?.industry).toMatchObject({ revision: 1, active: true });
  reload.room.dispose();
  const raw = store.load("g9")!;
  delete raw.industry;
  store.save("legacy", raw);
  const legacy = createRoom("legacy", store);
  expect(legacy.join("Eve").last("welcome")?.industry?.step).toBe(0);
  legacy.room.dispose();
  store.close();
});
