import { expect, test } from "bun:test";
import { MachineSim } from "../../src/server/machines/MachineSim";
import type { ServerPlayer } from "../../src/server/state/players";
import { hitsToFell, logsFrom, TreeLedger } from "../../src/server/state/TreeLedger";
import { MACHINES } from "../../src/shared/data/machines";
import { checkPlacement } from "../../src/shared/rules/placement";
import { TRUNK_RADIUS } from "../../src/shared/world/vegetation";
import { WorldGen } from "../../src/shared/world/worldgen";

const run = (sim: MachineSim, seconds: number) => {
  for (let t = 0; t < seconds; t += 0.05) sim.tick(0.05);
};

test("a fueled generator powers extractors in range; they fill and burn fuel by load", () => {
  const sim = new MachineSim();
  const ex = sim.add("extractor", 0, 0, 0, 30, 1);
  const lonely = sim.add("extractor", 100, 0, 0, 30, 2);
  const gen = sim.add("generator", 6, 0, 0, 30, null);
  run(sim, 2);
  expect(ex.powered).toBe(false); // no fuel yet
  gen.fuel.branches = 1;
  run(sim, 10);
  expect(ex.link).toBe(gen.id);
  expect(ex.working).toBe(true);
  expect(ex.stored).toBeCloseTo(10 * MACHINES.extractor.rate, 0);
  expect(gen.fuel.branches).toBe(0);
  expect(gen.burn).toBeCloseTo(15 - (MACHINES.extractor.drawKW / 1000) * 10, 0);
  expect(lonely.link).toBeNull();
  expect(lonely.stored).toBe(0);
});

test("an overloaded generator slows every extractor; a full hopper stops drawing power", () => {
  const sim = new MachineSim();
  const exs = [0, 1, 2].map((i) => sim.add("extractor", i * 4, 0, 0, 30, i));
  const gen = sim.add("generator", 4, 6, 0, 30, null);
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
  expect(strike()).toEqual({ felled: true, hits: hitsToFell(tree), logs: logsFrom(tree) });
  expect(strike()).toBeNull();
  expect(ledger.felled.has(tree.id)).toBe(true);
});
