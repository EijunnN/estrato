import { expect, test } from "bun:test";
import { MachineSim } from "../../src/server/machines/MachineSim";
import type { ServerPlayer } from "../../src/server/state/players";
import { branchesFrom, hitsToFell, logsFrom, TreeLedger } from "../../src/server/state/TreeLedger";
import { ITEMS } from "../../src/shared/data/items";
import { MACHINES } from "../../src/shared/data/machines";
import { networkStats } from "../../src/shared/rules/network";
import { checkPlacement } from "../../src/shared/rules/placement";
import { CABLE, checkWire } from "../../src/shared/rules/wiring";
import { TRUNK_RADIUS } from "../../src/shared/world/vegetation";
import { WorldGen } from "../../src/shared/world/worldgen";

const run = (sim: MachineSim, seconds: number) => {
  for (let t = 0; t < seconds; t += 0.05) sim.tick(0.05);
};

test("a fueled generator powers the extractors wired to it; they fill and burn fuel by load", () => {
  const sim = new MachineSim();
  const ex = sim.add("extractor", 0, 0, 0, 30, 1);
  const lonely = sim.add("extractor", 3, 3, 0, 30, 2); // close, but no cable
  const gen = sim.add("generator", 6, 0, 0, 30, null);
  sim.addCable(gen.id, ex.id, 2);
  run(sim, 2);
  expect(ex.powered).toBe(false); // no fuel yet
  gen.fuel.branches = 1;
  run(sim, 10);
  expect(ex.working).toBe(true);
  expect(ex.stored).toBeCloseTo(10 * MACHINES.extractor.rate, 0);
  expect(gen.fuel.branches).toBe(0);
  expect(gen.burn).toBeCloseTo((ITEMS.branches.fuelMJ ?? 0) - (MACHINES.extractor.drawKW / 1000) * 10, 0);
  expect(lonely.powered).toBe(false);
  expect(lonely.stored).toBe(0);
});

test("an overloaded generator slows every extractor; a full hopper stops drawing power", () => {
  const sim = new MachineSim();
  const exs = [0, 1, 2].map((i) => sim.add("extractor", i * 4, 0, 0, 30, i));
  const gen = sim.add("generator", 4, 6, 0, 30, null);
  for (const e of exs) sim.addCable(gen.id, e.id, 2);
  gen.fuel.logs = 3;
  run(sim, 10);
  const factor = MACHINES.generator.outputKW / (3 * MACHINES.extractor.drawKW);
  for (const e of exs) expect(e.stored).toBeCloseTo(10 * MACHINES.extractor.rate * factor, 0);
  expect(gen.load).toBeCloseTo(1, 1);
  for (const e of exs) e.stored = MACHINES.extractor.capacity;
  run(sim, 1);
  expect(gen.working).toBe(false);
  expect(exs[0]!.powered).toBe(true);
  expect(exs[0]!.working).toBe(false);
});

test("placement: extractors snap onto free deposits, generators keep off them", () => {
  const world = new WorldGen(1234);
  const d = world.depositsNear(0, 0, 70)[0]!;
  const from = { x: d.x + 6, z: d.z };
  const ex = checkPlacement(world, { type: "extractor", x: d.x + 1, z: d.z - 0.5, from, machines: [] });
  expect(ex).toMatchObject({ ok: true, x: d.x, z: d.z, node: d.id });
  const taken = [{ type: "extractor" as const, x: d.x, z: d.z, node: d.id }];
  expect(checkPlacement(world, { type: "extractor", x: d.x, z: d.z, from, machines: taken })).toMatchObject({
    ok: false,
  });
  expect(checkPlacement(world, { type: "generator", x: d.x, z: d.z, from, machines: [] })).toMatchObject({ ok: false });
  const far = { x: d.x + 200, z: d.z };
  expect(checkPlacement(world, { type: "extractor", x: d.x, z: d.z, from: far, machines: [] })).toMatchObject({
    ok: false,
    reason: "Demasiado lejos",
  });
});

test("trees fall after enough strikes and give logs, once", () => {
  const world = new WorldGen(99);
  let tree = null;
  for (let cx = -3; cx < 3 && !tree; cx++)
    for (let cz = -3; cz < 3 && !tree; cz++)
      tree = world.vegetationChunk(cx, cz).trees.find((t) => TRUNK_RADIUS[t.species] > 0) ?? null;
  if (!tree) throw new Error("no tree found");
  const ledger = new TreeLedger(world);
  expect(ledger.tree(tree.id)).toEqual(tree);
  const p = { state: { x: tree.x + 1, y: tree.y, z: tree.z }, lastMineAt: -1e9 } as ServerPlayer;
  let now = 0;
  const strike = () => {
    now += 1000;
    return ledger.chop(p, tree.id, now);
  };
  for (let i = 1; i < hitsToFell(tree); i++) expect(strike()).toEqual({ felled: false, hits: i });
  expect(strike()).toEqual({
    felled: true,
    hits: hitsToFell(tree),
    logs: logsFrom(tree),
    branches: branchesFrom(tree),
  });
  expect(branchesFrom(tree)).toBeGreaterThanOrEqual(2);
  expect(strike()).toBeNull();
  expect(ledger.felled.has(tree.id)).toBe(true);
});

test("wiring: one cable item per started 4 m, a span limit, a cap on cables per machine", () => {
  const gen = { id: 1, type: "generator" as const, x: 0, z: 0 };
  const ex = { id: 2, type: "extractor" as const, x: 9, z: 0 };
  expect(checkWire(ex, gen, [], { cable: 3 })).toEqual({ ok: true, meters: 9, cost: 3 });
  expect(checkWire(gen, ex, [], { cable: 2 })).toMatchObject({ ok: false, cost: 3 });
  expect(checkWire(ex, { ...ex, id: 3 }, [], { cable: 9 })).toMatchObject({ ok: false });
  expect(checkWire(gen, { ...ex, x: CABLE.MAX_SPAN + 1 }, [], { cable: 99 })).toMatchObject({ ok: false });
  const wired = [{ id: 1, a: 1, b: 2, cost: 3 }];
  expect(checkWire(gen, ex, wired, { cable: 9 })).toMatchObject({ ok: false, reason: "Ya están conectados" });
  const pole = { id: 4, type: "pole" as const, x: 0, z: 9 };
  expect(checkWire(ex, pole, wired, { cable: 9 })).toMatchObject({ ok: false }); // an extractor takes one cable
  const full = [5, 6, 7, 8].map((b, i) => ({ id: 10 + i, a: 4, b, cost: 1 }));
  expect(checkWire(gen, pole, full, { cable: 9 })).toMatchObject({ ok: false }); // poles take four
  expect(checkWire(gen, pole, [], { cable: 9 })).toMatchObject({ ok: true });
});

test("networks: generators joined through poles pool their output for every machine on the line", () => {
  const sim = new MachineSim();
  const g1 = sim.add("generator", 0, 0, 0, 30, null);
  const g2 = sim.add("generator", 40, 0, 0, 30, null);
  const p1 = sim.add("pole", 20, 0, 0, 30, null);
  const p2 = sim.add("pole", 40, 20, 0, 30, null);
  const exs = [0, 1, 2, 3, 4].map((i) => sim.add("extractor", 30 + i * 4, 30, 0, 30, i));
  const island = sim.add("extractor", 90, 90, 0, 30, 9);
  sim.addCable(g1.id, p1.id, 5);
  sim.addCable(p1.id, g2.id, 5);
  sim.addCable(g2.id, p2.id, 5);
  for (const e of exs.slice(0, 3)) sim.addCable(p2.id, e.id, 3);
  sim.addCable(exs[3]!.id, g2.id, 3);
  sim.addCable(exs[4]!.id, g1.id, 9);
  g1.fuel.logs = 5;
  g2.fuel.logs = 5;
  run(sim, 4);
  // 5 extractors × 90 kW = 450 kW against 2 × 240 kW: everyone runs at full speed.
  for (const e of exs) expect(e.stored).toBeCloseTo(4 * MACHINES.extractor.rate, 0);
  expect(g1.load).toBeCloseTo(450 / 480, 1);
  expect(g2.load).toBeCloseTo(450 / 480, 1);
  expect(p1.working && p2.working).toBe(true);
  expect(island.powered).toBe(false);
  // Cutting the middle span splits the line: g2 alone now carries 4 extractors (360 kW > 240 kW).
  sim.removeCable([...sim.cables.values()].find((c) => c.a === p1.id && c.b === g2.id)!.id);
  const before = exs[0]!.stored;
  run(sim, 4);
  expect(exs[0]!.stored - before).toBeCloseTo(4 * MACHINES.extractor.rate * (240 / 360), 0);
  expect(sim.cablesOf(p2.id)).toHaveLength(4);
});

test("a smelter melts ore into ingots while powered, and draws nothing without ore or room", () => {
  const sim = new MachineSim();
  const gen = sim.add("generator", 0, 0, 0, 30, null);
  const sm = sim.add("smelter", 8, 0, 0, 30, null);
  sim.addCable(gen.id, sm.id, 2);
  gen.fuel.logs = 5;
  run(sim, 2);
  expect(sm.working || gen.working).toBe(false); // no ore: no demand
  Object.assign(sm, { recipe: "ferrite_ingot", input: { ferrite_ore: 10 } });
  run(sim, 11); // 2 s per ingot
  expect(sm).toMatchObject({ working: true, input: { ferrite_ore: 5 }, output: { ferrite_ingot: 5 } });
  expect(gen.load).toBeCloseTo(MACHINES.smelter.drawKW / MACHINES.generator.outputKW, 2);
  run(sim, 20);
  expect(sm).toMatchObject({ working: false, powered: true, input: { ferrite_ore: 0 }, output: { ferrite_ingot: 10 } });
  expect(gen.working).toBe(false);
  Object.assign(sm, { input: { ferrite_ore: 5 }, output: { ferrite_ingot: MACHINES.smelter.capacity } });
  run(sim, 2);
  expect(sm.working).toBe(false); // output full
  expect(sm.input.ferrite_ore).toBe(5);
});

test("mixed demand: extractor (90 kW) and smelters (60 kW) slow down together on one generator", () => {
  const sim = new MachineSim();
  const gen = sim.add("generator", 0, 0, 0, 30, null);
  const ex = sim.add("extractor", 6, 0, 0, 30, 1);
  const sms = [0, 1, 2].map((i) => sim.add("smelter", -6, i * 4, 0, 30, null));
  for (const m of [ex, ...sms]) sim.addCable(gen.id, m.id, 2);
  for (const m of sms) Object.assign(m, { recipe: "ferrite_ingot", input: { ferrite_ore: 30 } });
  gen.fuel.logs = 5;
  run(sim, 10);
  const factor = 240 / (90 + 3 * 60);
  expect(ex.stored).toBeCloseTo(10 * MACHINES.extractor.rate * factor, 0);
  for (const m of sms) expect(m.output.ferrite_ingot).toBe(Math.floor((10 * factor) / 2));
  const stats = networkStats([gen, ex, ...sms]);
  expect(stats).toMatchObject({ consumers: 4, capacityKW: 240, demandKW: 270 });
  expect(gen.load).toBeCloseTo(1, 2);
});
