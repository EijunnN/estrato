import { describe, expect, test } from "bun:test";
import { decodeClientState, decodeSnapshot, encodeClientState, encodeSnapshot, PlayerFlags } from "../src/shared/protocol";
import { depositRadius, WorldGen } from "../src/shared/worldgen";

describe("protocol", () => {
  test("client state round-trips", () => {
    const s = { x: 12.5, y: -3.25, z: 100, yaw: 1.5, pitch: -0.4, flags: PlayerFlags.Grounded | PlayerFlags.Mining };
    const d = decodeClientState(new Uint8Array(encodeClientState(s)))!;
    expect(d.flags).toBe(s.flags);
    for (const k of ["x", "y", "z", "yaw", "pitch"] as const) expect(d[k]).toBeCloseTo(s[k], 4);
  });

  test("rejects malformed / non-finite state", () => {
    expect(decodeClientState(new Uint8Array(5))).toBeNull();
    const bad = encodeClientState({ x: NaN, y: 0, z: 0, yaw: 0, pitch: 0, flags: 0 });
    expect(decodeClientState(new Uint8Array(bad))).toBeNull();
  });

  test("snapshot round-trips", () => {
    const entries = [
      { id: 1, x: 1, y: 2, z: 3, yaw: 0.1, pitch: 0.2, flags: 1 },
      { id: 65535, x: -1, y: -2, z: -3, yaw: -0.1, pitch: -0.2, flags: 31 },
    ];
    const d = decodeSnapshot(encodeSnapshot(1234.5, entries))!;
    expect(d.time).toBe(1234.5);
    expect(d.entries.map((e) => e.id)).toEqual([1, 65535]);
    expect(d.entries[1]!.flags).toBe(31);
  });
});

describe("infinite world generation", () => {
  test("is deterministic per seed, anywhere (also far from spawn)", () => {
    const a = new WorldGen(42), b = new WorldGen(42);
    for (const [x, z] of [[10.3, -77.1], [25_000.5, -31_337.25], [-480_000, 2_000]] as const) {
      expect(a.height(x, z)).toBe(b.height(x, z));
    }
    expect(a.depositsNear(9000, -4000, 600)).toEqual(b.depositsNear(9000, -4000, 600));
    expect(a.vegetationChunk(140, -62)).toEqual(b.vegetationChunk(140, -62));
  });

  test("order of generation does not matter (chunks are independent)", () => {
    const a = new WorldGen(7), b = new WorldGen(7);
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
