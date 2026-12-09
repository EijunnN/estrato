import { describe, expect, test } from "bun:test";
import { depositRadius, TOXIC, WorldGen } from "../../src/shared/world/worldgen";

describe("infinite world generation", () => {
  test("is deterministic per seed, anywhere (also far from spawn)", () => {
    const a = new WorldGen(42),
      b = new WorldGen(42);
    for (const [x, z] of [
      [10.3, -77.1],
      [25_000.5, -31_337.25],
      [-480_000, 2_000],
    ] as const) {
      expect(a.height(x, z)).toBe(b.height(x, z));
    }
    expect(a.depositsNear(9000, -4000, 600)).toEqual(b.depositsNear(9000, -4000, 600));
    expect(a.vegetationChunk(140, -62)).toEqual(b.vegetationChunk(140, -62));
  });

  test("order of generation does not matter (chunks are independent)", () => {
    const a = new WorldGen(7),
      b = new WorldGen(7);
    a.vegetationChunk(3, 3);
    a.depositsNear(5000, 5000, 400);
    expect(a.vegetationChunk(-2, 9)).toEqual(b.vegetationChunk(-2, 9));
    expect(a.height(123.4, 987.6)).toBe(b.height(123.4, 987.6));
  });

  test("always spawns a starter ore field near spawn", () => {
    for (const seed of [1, 7, 99, 12345, 0xdeadbeef]) {
      expect(new WorldGen(seed).depositsNear(0, 0, 45).length).toBeGreaterThanOrEqual(2);
    }
  });

  test("the starter field is ferrite; coal and copper wait in the regions around spawn", () => {
    for (const seed of [1, 7, 99, 12345, 0xdeadbeef, 31, 2026]) {
      const w = new WorldGen(seed);
      expect(w.depositsNear(0, 0, 45).every((d) => d.type === "ferrite")).toBe(true);
      // The scanner reaches 320 m: there is always coal and copper within it.
      const near = w.depositsNear(0, 0, 320);
      expect([seed, near.some((d) => d.type === "coal"), near.some((d) => d.type === "copper")]).toEqual([
        seed,
        true,
        true,
      ]);
    }
  });

  test("far away, deposits are a deterministic mix of about 45 % ferrite, 25 % coal and 30 % copper", () => {
    const far = new WorldGen(31).depositsNear(-20_000, 9_000, 3_000);
    const share = (t: string) => far.filter((d) => d.type === t).length / far.length;
    expect(far.length).toBeGreaterThan(200);
    expect(share("coal")).toBeGreaterThan(0.17);
    expect(share("coal")).toBeLessThan(0.33);
    expect(share("copper")).toBeGreaterThan(0.22);
    expect(share("copper")).toBeLessThan(0.38);
    expect(share("ferrite")).toBeGreaterThan(0.37);
    expect(share("ferrite")).toBeLessThan(0.53);
    expect(new WorldGen(31).depositsNear(-20_000, 9_000, 3_000)).toEqual(far);
  });

  test("ids are stable and resolvable from anywhere", () => {
    const w = new WorldGen(5);
    const far = w.depositsNear(-12_000, 8_000, 800);
    expect(far.length).toBeGreaterThan(0);
    for (const d of far) expect(new WorldGen(5).deposit(d.id)).toEqual(d);
    const chunk = w.vegetationChunk(-40, 17);
    for (const br of chunk.branches) expect(new WorldGen(5).branch(br.id)).toEqual(br);
  });

  test("deposits sit on level ground wide enough for an extractor", () => {
    const w = new WorldGen(77);
    const nodes = [...w.depositsNear(0, 0, 60), ...w.depositsNear(3000, 3000, 1000)];
    expect(nodes.length).toBeGreaterThan(5);
    for (const n of nodes) {
      const r = depositRadius(n) + 1;
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
        expect(Math.abs(w.height(n.x + Math.cos(a) * r, n.z + Math.sin(a) * r) - n.y)).toBeLessThan(0.001);
      }
    }
  });
});

describe("toxic zones", () => {
  const SEEDS = [1, 5, 42, 99, 12345, 0xdeadbeef];

  test("the air is clean within 160 m of the spawn, for any seed", () => {
    for (const seed of SEEDS) {
      const w = new WorldGen(seed);
      for (let r = 0; r <= TOXIC.SAFE_RADIUS; r += 8)
        for (let a = 0; a < Math.PI * 2; a += 0.15) expect(w.toxicity(Math.cos(a) * r, Math.sin(a) * r)).toBe(0);
    }
  });

  test("a toxic zone with titanium lies 200–320 m out; titanium grows only in toxic air", () => {
    for (const seed of SEEDS) {
      const w = new WorldGen(seed);
      const near = w.depositsNear(0, 0, 340);
      const titanium = near.filter((d) => d.type === "titanium");
      const pocket = titanium.find((d) => Math.hypot(d.x, d.z) >= 200 && Math.hypot(d.x, d.z) <= 320);
      expect([seed, !!pocket]).toEqual([seed, true]);
      for (const d of titanium) expect(w.toxicity(d.x, d.z)).toBeGreaterThan(TOXIC.THRESHOLD);
      // The regions around the spawn still hold coal and copper on clean air.
      expect(near.some((d) => d.type === "coal" && w.toxicity(d.x, d.z) <= TOXIC.THRESHOLD)).toBe(true);
      expect(near.some((d) => d.type === "copper" && w.toxicity(d.x, d.z) <= TOXIC.THRESHOLD)).toBe(true);
    }
  });

  test("toxicity is deterministic and stays within 0..1", () => {
    const a = new WorldGen(77);
    const b = new WorldGen(77);
    for (let i = 0; i < 400; i++) {
      const x = Math.sin(i * 12.9898) * 3000;
      const z = Math.cos(i * 78.233) * 3000;
      const t = a.toxicity(x, z);
      expect(t).toBe(b.toxicity(x, z));
      expect(t >= 0 && t <= 1).toBe(true);
    }
  });
});
