import { expect, test } from "bun:test";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { POWER } from "../../../src/shared/data/constants";

/** A network with whatever `build` adds, all cabled to a pole, under a sun the test controls. */
function grid() {
  const light = { sun: 1 };
  const sim = new MachineSim(() => light.sun);
  const pole = sim.add("pole", 0, 0, 0, 0, null);
  const add = (...args: Parameters<MachineSim["add"]>) => {
    const m = sim.add(...args);
    sim.addCable(pole.id, m.id, 2);
    return m;
  };
  const run = (seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += 0.05) sim.tick(0.05);
  };
  return { sim, light, add, run, pole };
}

test("in the sun, solar panels cover the demand first: the generator keeps its fuel", () => {
  const { light, add, run } = grid();
  const gen = add("generator", 10, 0, 0, 0, null);
  gen.fuel.coal = 5;
  const drill = add("extractor", 20, 0, 0, 0, null);
  add("solar", 0, 10, 0, 0, null);
  run(30);
  expect([gen.fuel.coal, gen.burn, gen.working]).toEqual([5, 0, false]); // 90 kW < 120 kW of sun
  expect(drill.working).toBe(true);
  expect(drill.stored).toBeCloseTo(15, 0); // full speed
  light.sun = 0; // night: now the generator burns
  run(5);
  expect(gen.working).toBe(true);
  expect(gen.fuel.coal).toBe(4);
  expect(gen.load).toBeCloseTo(90 / 240, 2);
});

test("a cloudy dawn: panels give what they can and the generator only the rest", () => {
  const { light, add, run } = grid();
  light.sun = 0.5; // 60 kW of 120
  const gen = add("generator", 10, 0, 0, 0, null);
  gen.fuel.coal = 5;
  const panel = add("solar", 0, 10, 0, 0, null);
  add("extractor", 20, 0, 0, 0, null);
  run(2);
  expect(gen.load).toBeCloseTo(30 / 240, 2); // 90 - 60
  expect([panel.flow, panel.load]).toEqual([60, 0.5]);
});

test("what the panels have to spare charges the batteries (up to 180 kW each)", () => {
  const { add, run } = grid();
  add("solar", 0, 10, 0, 0, null);
  add("solar", 0, 14, 0, 0, null);
  add("extractor", 20, 0, 0, 0, null); // 90 of the 240 kW
  const bat = add("battery", 10, 0, 0, 0, null);
  run(10);
  expect(bat.flow).toBe(150);
  expect(bat.charge).toBeCloseTo(1.5, 3); // 150 kW × 10 s
  expect(bat.working).toBe(true);
  const alone = grid();
  for (let i = 0; i < 3; i++) alone.add("solar", 0, 10 + i * 4, 0, 0, null);
  const capped = alone.add("battery", 10, 0, 0, 0, null);
  alone.run(1);
  expect(capped.flow).toBe(POWER.CHARGE_KW); // 360 kW of sun, but a battery takes 180
});

test("at night the batteries keep the machines running, then they slow down and stop when they are empty", () => {
  const { light, add, run } = grid();
  light.sun = 0;
  const bat = add("battery", 10, 0, 0, 0, null);
  bat.charge = 1.8; // 20 s at 90 kW
  const drill = add("extractor", 20, 0, 0, 0, null);
  run(10);
  expect([drill.working, drill.powered, bat.flow]).toEqual([true, true, -90]);
  expect(drill.stored).toBeCloseTo(5, 1); // full speed on battery
  expect(bat.charge).toBeCloseTo(0.9, 3);
  run(15);
  expect(bat.charge).toBe(0);
  expect([drill.working, drill.powered]).toEqual([false, false]);
});

test("two batteries share the load; a full battery and no demand burn no fuel; generators charge empty ones", () => {
  const { light, add, run } = grid();
  light.sun = 0;
  const a = add("battery", 10, 0, 0, 0, null);
  const b = add("battery", 14, 0, 0, 0, null);
  a.charge = 30;
  b.charge = 30;
  for (let i = 0; i < 4; i++) add("extractor", 20 + i * 8, 0, 0, 0, null); // 360 kW
  run(1);
  expect([a.flow, b.flow]).toEqual([-180, -180]);

  const idle = grid();
  idle.light.sun = 0;
  const gen = idle.add("generator", 10, 0, 0, 0, null);
  gen.fuel.coal = 3;
  const full = idle.add("battery", 14, 0, 0, 0, null);
  full.charge = POWER.BATTERY_MJ;
  idle.run(5);
  expect([gen.fuel.coal, gen.burn, full.flow]).toEqual([3, 0, 0]);
  full.charge = 0; // empty: now the generator burns to fill it, at the battery's pace
  idle.run(5);
  expect(full.flow).toBe(POWER.CHARGE_KW);
  expect(gen.load).toBeCloseTo(180 / 240, 2);
  expect(full.charge).toBeCloseTo(0.9, 2);
});
