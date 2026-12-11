import { expect, test } from "bun:test";
import {
  biomePlant,
  CACTUS,
  CoverPlacer,
  FROST,
  REEDS,
  SPORE,
} from "../../src/client/world/groundcover/coverPlacement";
import { landmarkSites } from "../../src/client/world/life/Landmarks";
import { indexSites, siteDistance } from "../../src/client/world/terrain/siteMask";
import { WORLD } from "../../src/shared/data/constants";
import { WorldGen } from "../../src/shared/world/worldgen";

test("seeded landmarks stay on land, apart, beyond spawn and away from deposits", () => {
  for (const seed of [0, 1, 7, 41, 119, 8888, 1585245377, 0xffffffff]) {
    const world = new WorldGen(seed);
    const sites = landmarkSites(world);
    expect(sites).toEqual(landmarkSites(world));
    expect(sites.length).toBeWithin(6, 11);
    expect(new Set(sites.map((s) => s.arch)).size).toBe(2);
    for (const [i, p] of sites.entries()) {
      expect(Math.hypot(p.x, p.z)).toBeGreaterThan(180);
      expect(world.height(p.x, p.z)).toBeGreaterThan(WORLD.SEA_LEVEL);
      expect(world.nearDeposit(p.x, p.z, 24)).toBe(false);
      expect(world.depositsNear(p.x, p.z, 25)).toHaveLength(0);
      for (const other of sites.slice(i + 1))
        expect(Math.hypot(p.x - other.x, p.z - other.z)).toBeGreaterThanOrEqual(85);
    }
  }
});

test("wetland edges and dominant biome control alien cover", () => {
  const sea = WORLD.SEA_LEVEL;
  expect(biomePlant([1, 0, 0, 0], sea + 0.14, 0)).toBe(-1);
  expect(biomePlant([1, 0, 0, 0], sea + 0.15, 0)).toBe(REEDS);
  expect(biomePlant([1, 0, 0, 0], sea + 1.6, 0)).toBe(REEDS);
  expect(biomePlant([1, 0, 0, 0], sea + 1.61, 0)).toBe(-1);
  expect(biomePlant([0, 1, 0, 0], 4, 0.03)).toBe(CACTUS);
  expect(biomePlant([0, 0, 1, 0], 14, 0.03)).toBe(FROST);
  expect(biomePlant([0, 0, 0, 1], 3, 0.03)).toBe(SPORE);
  const world = new WorldGen(1585245377);
  const placer = new CoverPlacer(world);
  for (const [cx, cz, kind] of [
    [0, -2, REEDS],
    [-1, -3, CACTUS],
    [-3, -1, FROST],
    [0, 3, SPORE],
  ] as const) {
    const plants = placer.place(cx, cz, []);
    expect(plants.model.some((m) => m >> 1 === kind)).toBe(true);
    expect(placer.place(cx, cz, [])).toEqual(plants);
    for (let i = 0; i < plants.model.length; i++) {
      const x = plants.pos[2 * i]!,
        z = plants.pos[2 * i + 1]!;
      if (plants.model[i]! >> 1 === REEDS) expect(world.height(x, z) - sea).toBeWithin(0.149, 1.601);
    }
  }
});

test("offscreen and elevated builds exclude landmarks and cover even beyond the 40 GPU sites", () => {
  const builds = Array.from({ length: 60 }, (_, i) => ({
    x: i * 8,
    z: 0,
    y: 4,
    type: "foundation" as const,
    id: i,
    rot: 0,
  }));
  indexSites([{ x: -33, z: 0, type: "generator" }], builds);
  expect(siteDistance(472, 0, 2)).toBe(-4);
  expect(siteDistance(497, 0, 25)).toBe(21);
  expect(siteDistance(-32, 0, 2)).toBeLessThan(0);
  indexSites([], []);
  expect(siteDistance(472, 0, 25)).toBe(Infinity);
});
