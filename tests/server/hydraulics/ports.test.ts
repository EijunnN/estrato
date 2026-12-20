import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { pickPort } from "../../../src/client/pipes/ports/PortAim";
import { PipeSim } from "../../../src/server/pipes/PipeSim";
import { pipeEnd, pipeTo } from "../../../src/shared/rules/pipes";
import { buildRig } from "../../support/buildRig";

function setup() {
  const rig = buildRig({ pipe3: 84, pipe: 50 });
  const m = rig.build.machines;
  const pump = m.add("pump3", 0, 0, 0, 0, null);
  const plant = m.add("thermal", 6, 27, Math.PI, 0, null);
  pump.y = plant.y = 15;
  return { ...rig, pump, plant };
}
const world = { height: () => 0 };
test("a ray picks the last port even on a rotated plant, body keeps automatic routing", () => {
  const { pump, plant } = setup();
  for (const [m, i] of [
    [pump, 3],
    [plant, 1],
  ] as const) {
    const p = pipeEnd(m, world, m, i)!;
    const o = new Vector3(p.x, p.y, p.z + 8 * p.dz);
    const d = new Vector3(0, 0, -p.dz);
    expect(pickPort(world, [m], o, d, 38)?.slot).toBe(i);
    o.y += 2;
    expect(pickPort(world, [m], o, d, 38)).toBeUndefined();
  }
  expect(pipeTo(pump, world, 0, 16, "curve", 3)?.points[0]?.x).toBeCloseTo(1.65);
});
test("two distinct connections survive save and deliver water without duplication", () => {
  const { build, p, pump, plant } = setup();
  const a = pump.id,
    b = plant.id;
  build.handle(p, { t: "pipe", a, b, aSlot: 3, bSlot: 0, grade: 3 });
  build.handle(p, { t: "pipe", a: b, b: a, aSlot: 1, bSlot: 0, grade: 3 });
  const saved = build.pipes.save();
  expect(saved.pipes).toHaveLength(2);
  const sim = new PipeSim(build.machines);
  sim.load(saved.pipes, saved.next);
  expect(sim.list().map((l) => [l.aSlot, l.bSlot])).toEqual([
    [3, 0],
    [1, 0],
  ]);
  expect(p.inventory.pipe3).toBe(84 - sim.list().reduce((s, l) => s + l.cost, 0));
  pump.water = 60;
  sim.tick(1);
  expect(plant.water).toBe(32);
  expect(pump.water).toBe(28);
  expect(sim.list().map((l) => l.flow)).toEqual([20, 12]);
});
test("stale, invalid or occupied choices never redirect or charge another line", () => {
  const { build, p, pump, plant } = setup();
  const msg = { t: "pipe" as const, a: pump.id, b: plant.id };
  build.handle(p, { ...msg, aSlot: 3, bSlot: 1 });
  const stock = p.inventory.pipe;
  for (const aSlot of [3, -1, 4, 0.5, NaN]) build.handle(p, { ...msg, aSlot, bSlot: 0 });
  build.handle(p, { ...msg, aSlot: 0, bSlot: 1 });
  expect(build.pipes.list()).toHaveLength(1);
  expect(p.inventory.pipe).toBe(stock);
  build.handle(p, msg);
  expect(build.pipes.list()[1]?.bSlot).toBe(0);
});
