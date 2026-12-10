import { expect, test } from "bun:test";
import { RADIATION, uraniumRadiation } from "../../../src/shared/refining/radiation";
import { checkPlacement } from "../../../src/shared/rules/placement";
import { URANIUM } from "../../../src/shared/world/uranium";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";
import { powered, run } from "../../support/refineRig";

const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233];

test("every world has a uranium deposit 330–420 m from the spawn on firm land, the same every time", () => {
  for (const seed of SEEDS) {
    const world = new WorldGen(seed);
    const { x, z } = world.uranium;
    const d = Math.hypot(x, z);
    const there = world.depositsNear(x, z, 4).filter((n) => n.type === "uranium");
    expect([seed, d >= URANIUM.ANCHOR_MIN && d <= URANIUM.ANCHOR_MAX, there.length]).toEqual([seed, true, 1]);
    const again = new WorldGen(seed).depositsNear(x, z, 4).filter((n) => n.type === "uranium");
    expect(again).toEqual(there);
  }
});

test("no uranium within 320 m of the spawn", () => {
  for (const seed of SEEDS.slice(0, 6)) {
    const near = new WorldGen(seed).depositsNear(0, 0, URANIUM.MIN_DIST);
    expect([seed, near.filter((n) => n.type === "uranium").length]).toEqual([seed, 0]);
  }
});

test("uranium is radiactive within 14 m", () => {
  const world = new WorldGen(5);
  const { x, z } = world.uranium;
  expect(uraniumRadiation(world, x, z)).toBeCloseTo(1, 2);
  expect(uraniumRadiation(world, x + 10, z)).toBeGreaterThan(0);
  expect(uraniumRadiation(world, x + RADIATION.URANIUM_RADIUS + 1, z)).toBe(0);
});

test("an extractor on uranium drills uranium ore", () => {
  const world = new WorldGen(5); // buildRig's world
  const { x, z } = world.uranium;
  expect(checkPlacement(world, { type: "extractor", x, z, from: { x, z }, machines: [] }).ok).toBe(true);
  const { build, p, sent } = buildRig({ extractor: 1 });
  Object.assign(p.state, { x: x + 5, z });
  build.handle(p, { t: "build", item: "extractor", x, z, rot: 0 });
  expect(sent.findLast((m) => m.t === "built")).toEqual({ t: "built", ok: true }); // then its preview clears
  const ex = [...build.machines.all.values()].find((m) => m.type === "extractor")!;
  powered(build, ex);
  run(build, 6);
  expect([ex.ore, ex.working, ex.stored > 2]).toEqual(["uranium_ore", true, true]);
});
