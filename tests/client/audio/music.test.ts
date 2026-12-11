import { expect, test } from "bun:test";
import { Audio } from "../../../src/client/audio/Audio";
import {
  ARP_MASK,
  BASS_PATTERN,
  DRUM_PATTERNS,
  type MusicTheme,
  midiHz,
  musicMood,
  PHRASE_CHORDS,
  PROGRESSIONS,
  sectionOf,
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

test("every chillsynth progression has valid chords, syncopated lead phrases and 16-step masks", () => {
  expect(BASS_PATTERN.length).toBe(16);
  expect(DRUM_PATTERNS.kick.length).toBe(16);
  expect(DRUM_PATTERNS.snare.length).toBe(16);
  expect(DRUM_PATTERNS.hat.length).toBe(16);
  expect(PHRASE_CHORDS).toBe(16);
  for (const theme of THEMES) {
    const chords = PROGRESSIONS[theme];
    expect(chords.length).toBe(4);
    expect(ARP_MASK[theme].length).toBe(16);
    for (const c of chords) {
      expect(c.bass).toBeGreaterThanOrEqual(28);
      expect(c.bass).toBeLessThanOrEqual(55);
      expect(c.pad.length).toBeGreaterThanOrEqual(4);
      expect(c.arp.length).toBeGreaterThanOrEqual(4);
      expect(c.lead.length).toBeGreaterThanOrEqual(3);
      for (const n of c.pad) expect(n).toBeGreaterThan(c.bass);
      for (const n of c.arp) expect(n).toBeGreaterThanOrEqual(55);
      for (const [step, midi, dur] of c.lead) {
        expect(step >= 0 && step < 16).toBe(true);
        expect(midi).toBeGreaterThanOrEqual(60);
        expect(dur).toBeGreaterThanOrEqual(1);
      }
    }
    for (const v of ARP_MASK[theme]) expect(v >= 0 && v <= 1).toBe(true);
  }
});

test("song wave arrangement progresses cleanly through intro, groove, peak and outro", () => {
  const intro = sectionOf(0);
  const groove = sectionOf(2);
  const peak = sectionOf(4);
  const outroFade = sectionOf(15);
  expect([intro.section, groove.section, peak.section, outroFade.section]).toEqual([
    "intro",
    "groove",
    "peak",
    "outro",
  ]);
  expect(intro.drums).toBe(0);
  expect(intro.lead).toBe(0);
  expect(groove.drums).toBeGreaterThan(0);
  expect(groove.lead).toBe(0);
  expect(peak.drums).toBeGreaterThan(0);
  expect(peak.lead).toBeGreaterThan(0);
  expect(outroFade.drums).toBe(0);
  expect(outroFade.pad).toBeGreaterThan(0);
});

test("musicMood shifts cleanly between day, night and toxic biomes with bounded parameters", () => {
  const day = musicMood(0, 0);
  const night = musicMood(1, 0);
  const toxic = musicMood(0.2, 0.8);

  expect(day.theme).toBe("day");
  expect(night.theme).toBe("night");
  expect(toxic.theme).toBe("toxic");

  // Night cruises at 97 BPM Dreamwave with deeper bass, groove and lead than daytime.
  expect(night.bpm).toBeCloseTo(97, 1);
  expect(night.bpm).toBeGreaterThan(day.bpm);
  expect(night.bassGain).toBeGreaterThan(day.bassGain);
  expect(night.drumGain).toBeGreaterThan(day.drumGain);
  expect(night.leadGain).toBeGreaterThan(day.leadGain);
  expect(toxic.padCutoff).toBeLessThan(day.padCutoff);
  expect(toxic.bpm).toBeLessThan(day.bpm);

  for (const m of [day, night, toxic, musicMood(-1, 2)]) {
    for (const v of [m.bpm, m.padCutoff, m.bassCutoff, m.arpCutoff, m.leadCutoff])
      expect(Number.isFinite(v) && v > 0).toBe(true);
    for (const g of [m.padGain, m.bassGain, m.arpGain, m.drumGain, m.leadGain, m.duck])
      expect(g >= 0 && g <= 1).toBe(true);
  }
});

test("phrase breathing silences stay in a brief comfortable window", () => {
  for (let i = 0; i < 10; i++) {
    const s = silenceDuration(i);
    expect(s).toBeGreaterThanOrEqual(6);
    expect(s).toBeLessThanOrEqual(10);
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
