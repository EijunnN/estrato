import { expect, test } from "bun:test";
import { PipeSim } from "../../../src/server/pipes/PipeSim";
import { checkPipe } from "../../../src/shared/rules/pipes";
import { buildRig } from "../../support/buildRig";

for (const [grade, rate] of [
  [1, 5],
  [2, 10],
  [3, 20],
  [4, 40],
] as const) {
  test(`Mk.${grade} caps the whole trunk at ${rate * 60} L/min including branches`, () => {
    const {
      build: { machines: m, pipes },
    } = buildRig();
    const pump = m.add("pump4", 0, 0, 0, 0, null);
    pump.water = 100;
    const fork = m.add("pipe_support", 0, 15, 0, 0, null);
    const trunk = pipes.add(pump.id, fork.id, 8, 4, undefined, grade);
    const sinks = [-12, 12].map((x) => {
      const sink = m.add("annihilator", x, 30, 0, 0, null);
      pipes.add(fork.id, sink.id, 16, 8, undefined, 3);
      return sink;
    });
    const dead = pipes.add(fork.id, m.add("pipe_support", 0, 21, 0, 0, null).id, 6, 3);
    pipes.tick(1);
    expect(trunk.flow).toBeCloseTo(rate);
    expect(pump.water).toBeCloseTo(100 - rate);
    for (const sink of sinks) expect(sink.water).toBeCloseTo(rate / 2);
    expect(dead.flow).toBe(0);
  });
}
test("two parallel basic lines have independent capacity", () => {
  const {
    build: { machines: m, pipes },
  } = buildRig();
  const pump = m.add("pump3", 0, 0, 0, 0, null);
  pump.water = 100;
  for (const x of [-10, 10]) {
    const sink = m.add("fluid_tank", x, 20, 0, 0, null);
    pipes.add(pump.id, sink.id, 20, 10);
  }
  pipes.tick(1);
  expect(pump.water).toBe(90);
});
test("basic pipe fits both Mk.2 outlets without reusing a flange", () => {
  const {
    build: { machines: m, pipes },
  } = buildRig();
  const pump = m.add("pump2", 0, 0, 0, 0, null);
  for (const x of [-2, 2]) {
    const end = m.add("pipe_support", x, 18, 0, 0, null);
    const c = checkPipe({ height: () => -2 }, pump, end, pipes.all.values(), { pipe: 20 });
    if (!c.ok) throw Error(c.reason);
    expect(c.slots.aSlot).toBe(x < 0 ? 0 : 1);
    pipes.add(pump.id, end.id, c.path.length, c.cost, undefined, 1, c.slots);
  }
});
test("upgrade is atomic, preserves ports and returns exactly the installed grade", () => {
  const { build, p } = buildRig({ pipe2: 3 });
  const m = build.machines;
  const a = m.add("pump2", 0, 0, 0, 0, null),
    b = m.add("fluid_tank", 0, 12, 0, 0, null);
  const line = build.pipes.add(a.id, b.id, 8, 4, "straight", 1, { aSlot: 1 });
  const upgrade = () => build.handle(p, { t: "upgradePipe", pipe: line.id, grade: 2 });
  upgrade();
  expect(p.inventory.pipe2).toBe(3);
  expect(line.grade).toBeUndefined();
  p.inventory.pipe2 = 4;
  upgrade();
  upgrade();
  expect(p.inventory.pipe).toBe(4);
  expect(p.inventory.pipe2 ?? 0).toBe(0);
  const saved = build.pipes.save(),
    restored = new PipeSim(m);
  restored.load([...saved.pipes, { ...line, id: 99, grade: undefined }], 100);
  expect(restored.all.get(line.id)).toMatchObject({ grade: 2, aSlot: 1, style: "straight" });
  expect(restored.all.get(99)?.grade ?? 1).toBe(1);
  build.handle(p, { t: "unpipe", pipe: line.id });
  expect(p.inventory.pipe2).toBe(4);
  expect(p.inventory.pipe).toBe(4);
});
test("thermal station requires coal and consumes 150 L/min at 1.8 MW", () => {
  const { build } = buildRig(),
    m = build.machines;
  const plant = m.add("thermal", 0, 0, 0, 0, null);
  for (let i = 0; i < 20; i++) m.addCable(plant.id, m.add("extractor", 100 + i * 7, 100, 0, 0, null).id, 1);
  plant.water = 60;
  plant.fuel.logs = 5;
  build.tick(0.1);
  expect(plant.load).toBe(0);
  plant.fuel.coal = 10;
  build.tick(0.1);
  expect(plant.load).toBeCloseTo(1);
  expect(plant.water).toBeCloseTo(59.75);
  plant.water = 0;
  build.tick(0.1);
  expect(plant.load).toBe(0);
});
