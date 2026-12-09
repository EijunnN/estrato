import { expect, test } from "bun:test";
import { timbreOf } from "../../../src/client/audio/machines/timbres";
import { ambienceMix, waterNear } from "../../../src/client/audio/world/ambienceMix";
import type { MachineType } from "../../../src/shared/data/machines";
import type { BiomeWeights } from "../../../src/shared/world/worldgen";

const NEW: MachineType[] = ["gas_collector", "refinery", "reactor", "manufacturer"];
const WAVES = ["sine", "square", "sawtooth", "triangle"];
const FILTERS = ["lowpass", "highpass", "bandpass"];

test("the gas collector, refinery, reactor and manufacturer have sounds of their own, quiet and well formed", () => {
  for (const type of NEW)
    for (const load of [0, 0.5, 1]) {
      const t = timbreOf(type, load);
      expect(t).not.toBeNull();
      if (!t) continue;
      expect(WAVES).toContain(t.wave);
      expect(FILTERS).toContain(t.noise);
      for (const hz of [t.base, t.cutoff, t.hum, t.noiseFreq, t.pulse]) expect(hz).toBeGreaterThan(0);
      for (const g of [t.drone, t.humGain, t.noiseGain]) expect(g >= 0 && g <= 0.3).toBe(true);
      expect(t.depth >= 0 && t.depth <= 1).toBe(true);
    }
  const sigs = NEW.map((type) => JSON.stringify(timbreOf(type, 1)));
  expect(new Set(sigs).size).toBe(NEW.length); // all different
  const reactor = timbreOf("reactor", 0.5);
  expect(reactor!.base >= 55 && reactor!.base <= 60).toBe(true); // the 55–60 Hz field hum
  expect(timbreOf("manufacturer", 1)!.base).toBeLessThan(timbreOf("assembler", 1)!.base); // heavier servos
  expect(timbreOf("storage", 1)).toBeNull();
});

const W = (meadow: number, arid: number, tundra: number, toxic: number): BiomeWeights => [meadow, arid, tundra, toxic];

test("the ambience follows the biome, the water and the night", () => {
  const meadow = ambienceMix(W(1, 0, 0, 0), 0, 0, 2);
  const desert = ambienceMix(W(0, 1, 0, 0), 0, 0, 2);
  const tundra = ambienceMix(W(0, 0, 1, 0), 0, 0, 2);
  const toxic = ambienceMix(W(0, 0, 0, 1), 0, 0, 2);
  expect(desert.windFreq).toBeGreaterThan(meadow.windFreq); // drier, more open
  expect(tundra.wind).toBeGreaterThan(meadow.wind);
  expect(toxic.rumble).toBeGreaterThan(meadow.rumble * 3); // dense and low
  expect(toxic.windFreq).toBeLessThan(meadow.windFreq);
  const night = ambienceMix(W(1, 0, 0, 0), 0, 1, 2);
  expect([night.windFreq < meadow.windFreq, night.wind < meadow.wind, night.pad > 0, meadow.pad]).toEqual([
    true,
    true,
    true,
    0,
  ]);
  expect(ambienceMix(W(1, 0, 0, 0), 1, 0, 2).surf).toBeGreaterThan(meadow.surf);
  for (const m of [meadow, desert, tundra, toxic, night])
    for (const v of Object.values(m)) expect(Number.isFinite(v) && v >= 0).toBe(true);
});

test("water is heard near the shore, not from a hill above it", () => {
  const lake = (x: number) => (x > 5 ? -6 : 3); // a lake east of x = 5
  expect(waterNear(lake, { x: 0, y: -1, z: 0 })).toBeGreaterThan(0.3);
  expect(waterNear(lake, { x: 0, y: 40, z: 0 })).toBe(0);
  expect(waterNear(() => 4, { x: 0, y: -1, z: 0 })).toBe(0);
});
