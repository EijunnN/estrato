import { expect, test } from "bun:test";
import { Group, PointLight } from "three";
import { selectLights } from "../../../src/client/machines/lod/localLights";
import { AnimationClock, distant, shadowed } from "../../../src/client/machines/lod/machineLod";
import { machineMaterial } from "../../../src/client/materials/industrialMaterial";
import { QUALITY } from "../../../src/client/render/Quality";

test("shared machine paint wraps hue after rounding", () => {
  const m = machineMaterial(359);
  expect(machineMaterial(-1)).toBe(m);
  expect(machineMaterial(719.4)).toBe(m);
  expect(machineMaterial(359.6)).toBe(machineMaterial(0));
  expect(machineMaterial(1)).not.toBe(m);
});

test("bodies switch beyond 70 m and only return below 58 m", () => {
  let far = false;
  expect(
    [70, 71, 69, 61, 58, 57, 59].map((d) => {
      far = distant(far, d * d);
      return far;
    }),
  ).toEqual([false, true, true, true, true, false, false]);
});

test("shadow hysteresis follows the quality preset", () => {
  for (const { shadowDistance: d, ao, level } of Object.values(QUALITY)) {
    expect(ao).toBe(level === "high");
    const edge = d * 0.72;
    expect(shadowed(true, (edge + 0.1) ** 2, d)).toBe(false);
    expect(shadowed(false, (edge - 1) ** 2, d)).toBe(false);
    expect(shadowed(true, (edge - 1) ** 2, d)).toBe(true);
    expect(shadowed(false, (edge - 6) ** 2, d)).toBe(true);
  }
});

test("distant animations preserve elapsed time and immediately propagate status changes", () => {
  const clock = new AnimationClock(12);
  const look = { working: false, powered: false, load: 0, fill: 0 };
  const step = () => clock.step(0.02, 120 ** 2, look);
  expect(step()).toBe(0.02);
  expect(step()).toBe(0);
  look.powered = true;
  expect(step()).toBe(0.04);
  expect(step()).toBe(0);
  look.working = true;
  expect(step()).toBe(0.04);
  for (let i = 0; i < 9; i++) expect(step()).toBe(0);
  expect(step()).toBeCloseTo(0.2);
  expect(step()).toBe(0);
  expect(clock.step(0.02, 110 ** 2, look)).toBe(0.04);
});

test("reactors and welders keep a bounded set of real lights", () => {
  const machines = Array.from({ length: 12 }, (_, i) => {
    const group = new Group();
    group.position.x = i * 12;
    return { view: { group }, state: { working: i !== 0 }, lod: { light: new PointLight() } };
  });
  selectLights(machines, { x: 0, z: 0 });
  expect(machines.filter((m) => m.lod.light.visible)).toEqual(machines.slice(1, 5));
  selectLights(machines, { x: 140, z: 0 });
  expect(machines.filter((m) => m.lod.light.visible)).toEqual(machines.slice(-4));
});
