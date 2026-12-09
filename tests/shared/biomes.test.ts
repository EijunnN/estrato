import { expect, test } from "bun:test";
import { TerrainField } from "../../src/shared/world/terrain";
import { generateVegetationChunk, TRUNK_RADIUS } from "../../src/shared/world/vegetation";
import { BIOME, BIOMES, type BiomeId, type BiomeWeights, WorldGen } from "../../src/shared/world/worldgen";

const SEEDS = [1, 5, 42, 987654321, 2024];

/** Points on rings around the spawn, every `step` m out to `max`. */
function* rings(min: number, max: number, step: number) {
  for (let r = min; r <= max; r += step)
    for (let a = 0; a < 48; a++)
      yield [Math.cos((a / 48) * Math.PI * 2) * r, Math.sin((a / 48) * Math.PI * 2) * r] as const;
}

test("the spawn is always meadow, and the biomes only fade in past it", () => {
  for (const seed of SEEDS) {
    const world = new WorldGen(seed);
    for (const [x, z] of rings(0, BIOME.SPAWN_RADIUS - 1, 15)) expect(world.biomeWeights(x, z)).toEqual([1, 0, 0, 0]);
    expect(world.biome.at(0, 0)).toBe("meadow");
  }
});

test("biome weights are each 0..1, sum to 1, and are the same for the same seed", () => {
  const a = new WorldGen(42);
  const b = new WorldGen(42);
  const c = new WorldGen(43);
  let differs = 0;
  for (const [x, z] of rings(150, 1500, 90)) {
    const w = a.biomeWeights(x, z);
    expect(w.every((v) => v >= 0 && v <= 1)).toBe(true);
    expect(w.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 9);
    expect(b.biomeWeights(x, z)).toEqual(w);
    if (c.biome.at(x, z) !== a.biome.at(x, z)) differs++;
  }
  expect(differs).toBeGreaterThan(20); // another seed, another map
});

test("exploring finds arid badlands, tundra and toxic land in every world", () => {
  for (const seed of SEEDS) {
    const world = new WorldGen(seed);
    const found = new Map<BiomeId, number>();
    for (const [x, z] of rings(150, 1400, 25)) {
      const id = world.biome.at(x, z);
      found.set(id, Math.min(found.get(id) ?? Infinity, Math.hypot(x, z)));
    }
    expect([...found.keys()].sort()).toEqual([...BIOMES].sort());
    expect(Math.max(...found.values())).toBeLessThan(900); // none of them is far off
  }
});

test("toxic land lies where the air is toxic (from 0.25)", () => {
  const world = new WorldGen(5);
  for (const [x, z] of rings(150, 1200, 40)) {
    const w: BiomeWeights = world.biomeWeights(x, z);
    if (world.toxicity(x, z) < BIOME.TOXIC_FROM) expect(w[3]).toBe(0);
    if (world.toxicity(x, z) >= BIOME.TOXIC_FULL && Math.hypot(x, z) >= BIOME.OPEN_RADIUS) expect(w[3]).toBe(1);
  }
});

test("TerrainField.baseHeight is unchanged: old saves keep the very same relief", () => {
  const pts = [
    [0, 0],
    [37.5, -12.25],
    [250, 310],
    [-812, 95],
    [1500, -1500],
    [-3333, 4444],
  ] as const;
  const golden: Record<number, number[]> = {
    1: [1.2, 1.8194079238245535, 0.9334965718385382, -1.0873901029744668, -4.600556962213329, 4.608949423124917],
    987654321: [
      1.2, -0.09806936749478157, 11.079282268218554, 17.23285413693017, -4.325149269307546, -0.30217594249087726,
    ],
  };
  for (const [seed, heights] of Object.entries(golden)) {
    const t = new TerrainField(Number(seed));
    expect(pts.map(([x, z]) => t.baseHeight(x, z))).toEqual(heights);
  }
});

test("biomes keep every tree's id and place, and never give a trunk where there was none or a thicker one", () => {
  for (const seed of [5, 42]) {
    const world = new WorldGen(seed);
    const plain = new WorldGen(seed);
    plain.biomeWeights = (_x, _z, out = [1, 0, 0, 0]) => Object.assign(out, [1, 0, 0, 0]);
    for (const [cx, cz] of [
      [4, 1],
      [-5, 3],
      [7, -6],
      [-9, -9],
      [12, 2],
    ] as const) {
      const now = generateVegetationChunk(world, cx, cz).trees;
      const before = generateVegetationChunk(plain, cx, cz).trees;
      expect(now.map((t) => [t.id, t.x, t.z])).toEqual(before.map((t) => [t.id, t.x, t.z]));
      for (const [i, t] of now.entries())
        expect(TRUNK_RADIUS[t.species]).toBeLessThanOrEqual(TRUNK_RADIUS[before[i]!.species]);
    }
  }
});
