import { expect, test } from "bun:test";
import { clicks } from "../../../src/client/audio/feel/cues";
import { oreTone, surface } from "../../../src/client/audio/feel/materials";
import { ceiling, VoiceBudget } from "../../../src/client/audio/feel/mix";
import { tickRate, transition } from "../../../src/client/audio/feel/soundscape";
import { musicMood } from "../../../src/client/audio/music/chords";
import { approach, bassAt, score } from "../../../src/client/audio/music/score";
import type { BiomeWeights } from "../../../src/shared/world/worldgen";

test("voices stay in the current harmony, with varied answers and rests", () => {
  for (const theme of ["day", "night", "toxic"] as const) {
    const phrases = new Set<string>();
    for (let i = 0; i < 16; i++) {
      const chord = score(theme, i, 0);
      phrases.add(JSON.stringify(chord.lead));
      for (const [step, n, len] of chord.lead) {
        expect(chord.arp).toContain(n);
        expect(step + len).toBeLessThanOrEqual(16);
      }
    }
    expect(phrases.size).toBeGreaterThan(6);
    expect(score(theme, 4, 1)).not.toEqual(score(theme, 4, 0));
  }
  const notes = Array.from({ length: 16 }, (_, i) => bassAt(0, i));
  expect(notes.some((n) => !n.velocity)).toBe(true);
  expect(notes.some((n) => n.length > 2)).toBe(true);
});
test("tempo and cutoff cross thresholds continuously, independently of frame rate", () => {
  for (const t of [0.42, 0.45]) {
    const a = musicMood(t - 0.0001, t - 0.0001),
      b = musicMood(t + 0.0001, t + 0.0001);
    expect(Math.abs(a.bpm - b.bpm)).toBeLessThan(0.01);
    expect(Math.abs(a.padCutoff - b.padCutoff)).toBeLessThan(1);
  }
  expect(approach(approach(0, 1, 2), 1, 2)).toBeCloseTo(approach(0, 1, 4));
});
test("actual supporting floor wins over ground, water and upper storeys", () => {
  const p = { x: 0, y: 0, z: 0 };
  const world = (i: number) => ({
    normal: () => [0, 1, 0],
    biomeWeights: (): BiomeWeights => [+(i === 0), +(i === 1), +(i === 2), +(i === 3)],
  });
  expect([0, 1, 2, 3].map((i) => surface(world(i), [], p, false, 0))).toEqual(["grass", "sand", "snow", "rock"]);
  expect(surface(world(0), [], p, false, 0.4)).toBe("water");
  const slab = { ...p, type: "foundation" as const, id: 1, rot: 0 };
  expect(surface(world(0), [slab], p, false, 0)).toBe("concrete");
  expect(surface(world(0), [slab], p, true, 0)).toBe("metal");
  expect(surface(world(0), [{ ...slab, type: "roof" }], p, false, 0)).toBe("metal");
  expect(surface(world(0), [{ ...slab, y: 4 }], p, false, 0)).toBe("grass");
});
test("spatial bursts reserve local voices and slots expire on audio time", () => {
  const b = new VoiceBudget(20);
  expect(b.take(0, 1, 13, true)).toBe(true);
  expect(b.take(0.5, 0.1, 1, true)).toBe(false);
  expect(b.take(0.5, 0.55, 7)).toBe(true);
  expect(b.take(0.8, 0.2)).toBe(false);
  expect(b.take(1, 0.1, 13)).toBe(true);
  for (const x of [0.1, 0.5, -0.42]) expect(ceiling(x)).toBe(x);
  for (const x of [2, -80, 1]) expect(Math.abs(ceiling(x))).toBeLessThanOrEqual(0.921);
});
test("no false edge on first sync, distinct actions and filtered radiation", () => {
  expect(transition("power_switch", undefined, true)).toBeUndefined();
  expect(transition("power_switch", true, false)).toBe("close");
  expect(transition("power_switch", false, true)).toBe("open");
  expect(transition("sign_panel", false, true)).toBe("signal");
  expect(transition("logic_sensor", true, true)).toBeUndefined();
  expect(tickRate(1, false)).toBeGreaterThan(tickRate(0.2, false));
  expect(tickRate(1, true)).toBeLessThan(tickRate(1, false));
  expect(new Set(Object.values(oreTone)).size).toBe(6);
  expect(new Set(Object.values(clicks).map((x) => x.join())).size).toBe(Object.keys(clicks).length);
});
