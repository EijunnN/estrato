import { expect, test } from "bun:test";
import {
  advanceDay,
  DAY_SECONDS,
  DAY_START,
  dayClock,
  nightFactor,
  sunDirection,
  sunFactor,
} from "../../src/shared/world/dayCycle";

test("the sun gives full power at noon, a soft ramp at dawn and dusk and nothing at night", () => {
  expect(sunFactor(0.25)).toBe(1);
  expect(sunFactor(0.75)).toBe(0);
  expect(sunFactor(0.55)).toBe(0); // just after sunset
  const dawn = sunFactor(0.03);
  expect(dawn).toBeGreaterThan(0);
  expect(dawn).toBeLessThan(0.5);
  expect(sunFactor(0.06)).toBeGreaterThan(dawn); // it keeps rising through the morning
  expect(sunFactor(0.47)).toBeLessThan(1); // and fades before sunset
  expect([nightFactor(0.25), nightFactor(0.75)]).toEqual([0, 1]);
});

test("a whole cycle lasts 12 minutes: a long day (~8 min of sun) and a short dark night (~2.5 min)", () => {
  const dt = 0.05;
  let t = DAY_START;
  let sunny = 0;
  let dark = 0;
  for (let s = 0; s < DAY_SECONDS; s += dt) {
    if (sunFactor(t) > 0) sunny += dt;
    if (nightFactor(t) > 0.99) dark += dt;
    t = advanceDay(t, dt);
  }
  expect(t).toBeCloseTo(DAY_START, 3); // back where it started
  expect(sunny).toBeGreaterThan(7 * 60);
  expect(sunny).toBeLessThan(8.2 * 60);
  expect(dark).toBeGreaterThan(2 * 60);
  expect(dark).toBeLessThan(3 * 60);
  expect(advanceDay(0.9, 0)).toBe(0.9);
  expect(advanceDay(0.99, DAY_SECONDS)).toBeCloseTo(0.99, 6); // a whole cycle in one step
  expect(advanceDay(Number.NaN, 0)).toBe(DAY_START);
});

test("the sun rises, peaks 60° high at noon and sets; the clock reads like a 24 h day", () => {
  const noon = sunDirection(0.25);
  expect(noon.y).toBeCloseTo(Math.sin(Math.PI / 3), 6);
  expect(Math.hypot(noon.x, noon.y, noon.z)).toBeCloseTo(1, 6);
  expect(sunDirection(0).y).toBeCloseTo(0, 6);
  expect(sunDirection(0.75).y).toBeLessThan(-0.8);
  expect([dayClock(0), dayClock(0.25), dayClock(0.5), dayClock(0.75)]).toEqual(["06:00", "12:00", "18:00", "00:00"]);
});
