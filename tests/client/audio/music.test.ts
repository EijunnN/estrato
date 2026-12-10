import { expect, test } from "bun:test";
import { Audio } from "../../../src/client/audio/Audio";
import {
  ARP_MASK,
  BASS_PATTERN,
  type MusicTheme,
  midiHz,
  musicMood,
  PHRASE_CHORDS,
  PROGRESSIONS,
  silenceDuration,
} from "../../../src/client/audio/music/chords";
import { playSynthUi } from "../../../src/client/audio/music/synthUi";
import type { UiSound } from "../../../src/client/audio/sfx";

const THEMES: readonly MusicTheme[] = ["day", "night", "toxic"];
const UI_SOUNDS: readonly UiSound[] = ["open", "close", "hover", "click", "error", "done", "mark", "scan", "unlock"];

test("midiHz maps standard reference pitches accurately", () => {
  expect(midiHz(69)).toBeCloseTo(440, 4);
  expect(midiHz(57)).toBeCloseTo(220, 4);
  expect(midiHz(81)).toBeCloseTo(880, 4);
  expect(midiHz(60)).toBeCloseTo(261.6256, 3);
});

test("every synthwave progression has valid chords, bass roots and 16-step masks", () => {
  expect(BASS_PATTERN.length).toBe(16);
  expect(PHRASE_CHORDS).toBeGreaterThanOrEqual(4);
  for (const theme of THEMES) {
    const chords = PROGRESSIONS[theme];
    expect(chords.length).toBe(4);
    expect(ARP_MASK[theme].length).toBe(16);
    for (const c of chords) {
      expect(c.bass).toBeGreaterThanOrEqual(28);
      expect(c.bass).toBeLessThanOrEqual(55);
      expect(c.pad.length).toBeGreaterThanOrEqual(4);
      expect(c.arp.length).toBeGreaterThanOrEqual(4);
      for (const n of c.pad) expect(n).toBeGreaterThan(c.bass);
      for (const n of c.arp) expect(n).toBeGreaterThanOrEqual(55);
    }
    for (const v of ARP_MASK[theme]) expect(v >= 0 && v <= 1).toBe(true);
  }
});

test("musicMood shifts cleanly between day, night and toxic biomes with bounded parameters", () => {
  const day = musicMood(0, 0);
  const night = musicMood(1, 0);
  const toxic = musicMood(0.2, 0.8);

  expect(day.theme).toBe("day");
  expect(night.theme).toBe("night");
  expect(toxic.theme).toBe("toxic");

  // Night leans harder into the classic synthwave pulsing bass & arpeggio than daytime.
  expect(night.bassGain).toBeGreaterThan(day.bassGain * 2);
  expect(night.arpGain).toBeGreaterThan(day.arpGain);
  expect(night.bpm).toBeGreaterThan(day.bpm);
  // Toxic stays darker (lower pad cutoff) and slower.
  expect(toxic.padCutoff).toBeLessThan(day.padCutoff);
  expect(toxic.bpm).toBeLessThan(night.bpm);

  for (const m of [day, night, toxic, musicMood(-1, 2)]) {
    for (const v of [m.bpm, m.padCutoff, m.bassCutoff, m.arpCutoff]) expect(Number.isFinite(v) && v > 0).toBe(true);
    for (const g of [m.padGain, m.bassGain, m.arpGain]) expect(g >= 0 && g <= 1).toBe(true);
  }
});

test("phrase breathing silences stay in a comfortable window", () => {
  for (let i = 0; i < 10; i++) {
    const s = silenceDuration(i);
    expect(s).toBeGreaterThanOrEqual(16);
    expect(s).toBeLessThanOrEqual(28);
  }
});

test("synth UI sounds are safe before Audio.init() is called", () => {
  const audio = new Audio();
  audio.setVolume(0.7, 0.5);
  expect(audio.bus()).toBeNull();
  for (const kind of UI_SOUNDS) {
    expect(() => playSynthUi(audio, kind)).not.toThrow();
  }
});
