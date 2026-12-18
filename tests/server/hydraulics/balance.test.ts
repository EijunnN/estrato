import { expect, test } from "bun:test";
import { machineHint, pumpHint } from "../../../src/client/pipes/pumpHint";
import { MACHINES } from "../../../src/shared/data/machines";
import { RECIPES } from "../../../src/shared/data/recipes";
import { limit } from "../../../src/shared/hydraulics/lines";
import { t } from "../../../src/shared/i18n/t";
import { buildRig } from "../../support/buildRig";

test("pump and pipe unlocks match the materials of each era", () => {
  const tech = (id: string) => RECIPES.find((r) => r.output === id)?.tech;
  expect([tech("pump2"), tech("pipe2")]).toEqual(["steam", "steam"]);
  expect([tech("pump3"), tech("pipe3")]).toEqual(["nuclear", "nuclear"]);
  expect([tech("pump4"), tech("pipe4")]).toEqual(["energy", "energy"]);
  expect([limit(1), limit(2), limit(3), limit(4)]).toEqual([5, 10, 20, 40]);
});
for (const [type, rate, kw] of [
  ["pump", 120, 45],
  ["pump2", 480, 160],
  ["pump3", 960, 280],
  ["pump4", 2400, 600],
] as const) {
  test(`${type} produces ${rate} L/min with ${kw} kW`, () => {
    const { build } = buildRig(),
      m = build.machines;
    const pump = m.add(type, 0, 0, 0, 0, null);
    const gen = m.add("thermal", 20, 0, 0, 0, null);
    gen.water = 60;
    gen.fuel.coal = 10;
    m.addCable(gen.id, pump.id, 10);
    for (let i = 0; i < 10; i++) build.tick(0.1);
    expect(pump.water * 60).toBeCloseTo(rate);
    expect(gen.load * MACHINES.thermal.outputKW).toBeCloseTo(kw);
  });
}
test("Mk.2 outlet warning clears on upgrade or second line and respects overclock", () => {
  const { build, p } = buildRig({ pipe2: 4 });
  const m = build.machines,
    pipes = build.pipes;
  const pump = m.add("pump2", 0, 0, 0, 0, null);
  pump.working = true;
  const line = pipes.add(pump.id, 2, 8, 4);
  expect(machineHint(pump, pipes)).toContain("300");
  expect(machineHint(pump, pipes)).toContain("480");
  expect(machineHint(pump, pipes)).toContain("Mk.2");
  const second = pipes.add(pump.id, 3, 8, 4);
  expect(pumpHint(pump, pipes.of(pump.id))).toBeUndefined();
  pipes.remove(second.id);
  build.handle(p, { t: "upgradePipe", pipe: line.id, grade: 2 });
  expect(pumpHint(pump, pipes.of(pump.id))).toBeUndefined();
  pump.overclock = 1;
  expect(machineHint(pump, pipes)).toContain("720");
  pump.standby = true;
  expect(machineHint(pump, pipes)).toBe(t("status.paused"));
});
test("Mk.4 needs two Mk.3 outlets even when the pump buffer fills", () => {
  const {
    build: { machines: m, pipes },
  } = buildRig();
  const pump = m.add("pump4", 0, 0, 0, 0, null);
  pump.water = MACHINES.pump4.capacity;
  pipes.add(pump.id, 2, 8, 4, undefined, 3);
  expect(machineHint(pump, pipes)).toContain("2400");
  pipes.add(pump.id, 3, 8, 4, undefined, 3);
  expect(machineHint(pump, pipes)).toBe(t("status.outputFull"));
});

test("one superconducting line handles nominal flow, two handle double speed", () => {
  const { build, p } = buildRig({ pipe4: 5 });
  const { machines: m, pipes } = build;
  const pump = m.add("pump4", 0, 0, 0, 0, null);
  const hub = m.add("pipe_support", 0, 18, 0, 0, null);
  const line = pipes.add(pump.id, hub.id, 10, 5, "curve", 3, { aSlot: 2 });
  const hint = () => pumpHint(pump, pipes.of(pump.id));
  expect(hint()).toContain("Mk.4");
  build.handle(p, { t: "upgradePipe", pipe: line.id, grade: 4 });
  expect(p.inventory.pipe3).toBe(5);
  expect(p.inventory.pipe4 ?? 0).toBe(0);
  expect(hint()).toBeUndefined();
  expect(pipes.save().pipes[0]).toMatchObject({ grade: 4, aSlot: 2 });
  pump.overclock = 2;
  expect(hint()).toContain("4800");
  const other = pipes.add(pump.id, m.add("pipe_support", 8, 18, 0, 0, null).id, 10, 5, "curve", 4, { aSlot: 3 });
  expect(hint()).toBeUndefined();
  pipes.remove(other.id);
  build.handle(p, { t: "unpipe", pipe: line.id });
  expect(p.inventory.pipe4).toBe(5);
});
