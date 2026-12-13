/**
 * Musical theory, Chillsynth / Dreamwave progressions and section arrangement for the procedural soundtrack.
 * Inspired by nostalgic ~94–97 BPM analog Dreamwave (warm Maj7/Min9 voicings, sidechained stereo pads,
 * soft 80s drums and expressive syncopated gliding synth leads). Pure data & math (no DOM / Web Audio).
 */

export type MusicTheme = "day" | "night" | "toxic";
export type MusicSection = "intro" | "groove" | "peak" | "outro";

/** One melodic note inside a 16-step chord: [eighthStep (0..15), midiNote, durationInEighths]. */
export type LeadHit = readonly [number, number, number];

export interface Chord {
  bass: number;
  pad: readonly number[];
  arp: readonly number[];
  lead: readonly LeadHit[];
}

export interface MusicMood {
  theme: MusicTheme;
  bpm: number;
  padCutoff: number;
  bassCutoff: number;
  arpCutoff: number;
  leadCutoff: number;
  padGain: number;
  bassGain: number;
  arpGain: number;
  drumGain: number;
  leadGain: number;
  /** Pad sidechain ducking depth on each kick hit (0..0.6). */
  duck: number;
}

export interface SectionMix {
  section: MusicSection;
  pad: number;
  bass: number;
  arp: number;
  drums: number;
  snare: number;
  lead: number;
}

/** Convert a MIDI note number (A4 = 69 -> 440 Hz) to frequency in Hz. */
export const midiHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

const ch = (bass: number, pad: readonly number[], arp: readonly number[], flatLead: readonly number[]): Chord => {
  const lead: LeadHit[] = [];
  for (let i = 0; i + 2 < flatLead.length; i += 3) lead.push([flatLead[i]!, flatLead[i + 1]!, flatLead[i + 2]!]);
  return { bass, pad, arp, lead };
};

/**
 * Three original Chillsynth / Dreamwave progressions:
 * - night: dreamy F#m9 -> Dmaj7 -> Amaj7 -> Eadd9 (~97 BPM, cosmic nostalgic orbit)
 * - day:   sunlit Dmaj7 -> Aadd9 -> F#m9 -> E6/9 (~94 BPM, warm shimmering horizon)
 * - toxic: brooding Em9 -> Cmaj7#11 -> Am9 -> Bsus4 (~86 BPM, hazy half-time)
 */
export const PROGRESSIONS: Record<MusicTheme, readonly Chord[]> = {
  night: [
    ch(42, [54, 57, 61, 64, 68], [66, 69, 73, 76, 80, 73], [0, 73, 3, 3, 76, 3, 6, 78, 4, 10, 76, 3, 14, 73, 2]),
    ch(38, [50, 54, 57, 61, 64], [62, 66, 69, 73, 76, 69], [0, 73, 3, 3, 71, 3, 6, 69, 5, 12, 73, 4]),
    ch(45, [52, 57, 61, 64, 68], [69, 73, 76, 80, 81, 76], [0, 76, 3, 3, 80, 3, 6, 81, 4, 10, 80, 3, 14, 76, 2]),
    ch(40, [52, 56, 59, 61, 66], [64, 68, 71, 73, 78, 71], [0, 73, 3, 3, 71, 4, 8, 68, 4, 12, 71, 4]),
  ],
  day: [
    ch(38, [50, 54, 57, 61, 66], [66, 69, 73, 76, 78, 73], [0, 78, 3, 3, 76, 3, 6, 73, 5, 12, 76, 4]),
    ch(45, [52, 57, 59, 61, 64], [69, 71, 73, 76, 81, 76], [0, 73, 3, 3, 76, 3, 6, 81, 4, 10, 76, 4]),
    ch(42, [54, 57, 61, 64, 68], [66, 69, 73, 76, 78, 73], [0, 73, 3, 3, 71, 3, 6, 69, 5, 12, 71, 4]),
    ch(40, [52, 56, 59, 61, 66], [64, 68, 71, 73, 76, 71], [0, 73, 3, 3, 71, 4, 8, 68, 4, 12, 66, 4]),
  ],
  toxic: [
    ch(40, [52, 55, 59, 62, 66], [64, 67, 71, 74, 78, 71], [0, 71, 4, 6, 74, 4, 12, 71, 4]),
    ch(36, [48, 55, 59, 64, 66], [60, 64, 66, 71, 76, 66], [0, 71, 4, 6, 66, 5, 12, 64, 4]),
    ch(45, [52, 57, 60, 64, 71], [69, 72, 76, 79, 83, 76], [0, 76, 4, 6, 74, 4, 12, 71, 4]),
    ch(35, [47, 54, 59, 64, 66], [59, 64, 66, 71, 76, 66], [0, 66, 4, 6, 71, 5, 12, 66, 4]),
  ],
};

/** Driving 16-step eighth-note chillsynth bass velocity pattern (8 beats per chord). */
export const BASS_PATTERN: readonly number[] = [
  1.0, 0.58, 0.82, 0.56, 0.95, 0.58, 0.84, 0.64, 0.98, 0.58, 0.82, 0.58, 0.92, 0.56, 0.85, 0.68,
];

/** Classic 80s chillsynth drum step patterns over 16 eighth-notes (2 bars of 4/4). */
export const DRUM_PATTERNS = {
  kick: [1, 0, 0, 0, 0.94, 0, 0, 0.4, 1, 0, 0, 0, 0.94, 0, 0.42, 0] as readonly number[],
  snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] as readonly number[],
  hat: [
    0.58, 0.36, 0.7, 0.42, 0.58, 0.36, 0.76, 0.48, 0.58, 0.36, 0.7, 0.42, 0.58, 0.42, 0.78, 0.52,
  ] as readonly number[],
};

/** Shimmering arpeggio trigger mask over 16 eighth-notes. */
export const ARP_MASK: Record<MusicTheme, readonly number[]> = {
  day: [0.85, 0, 0.58, 0.45, 0.72, 0, 0.52, 0.4, 0.82, 0, 0.58, 0.42, 0.76, 0, 0.6, 0.42],
  night: [0.9, 0.45, 0.68, 0.52, 0.82, 0.45, 0.74, 0.55, 0.88, 0.45, 0.66, 0.5, 0.8, 0.48, 0.7, 0.52],
  toxic: [0.75, 0, 0, 0.45, 0.6, 0, 0, 0.4, 0.72, 0, 0, 0.45, 0.58, 0, 0.42, 0],
};

/** Full musical wave: 16 chords (~80 s), followed by a brief calm breather. */
export const PHRASE_CHORDS = 16;

/** Evolving Dreamwave arrangement: lush intro (2 chords) → groove (2) → full lead peak (8) → dreamy outro (4). */
export function sectionOf(chordIndex: number): SectionMix {
  const c = ((chordIndex % PHRASE_CHORDS) + PHRASE_CHORDS) % PHRASE_CHORDS;
  if (c < 2) return { section: "intro", pad: 0.95, bass: 0.7 + c * 0.15, arp: 0.78, drums: 0, snare: 0, lead: 0 };
  if (c < 4) return { section: "groove", pad: 1.0, bass: 1.0, arp: 0.92, drums: 0.92, snare: 0.88, lead: 0 };
  if (c < 12) return { section: "peak", pad: 1.0, bass: 1.0, arp: 0.82, drums: 1.0, snare: 1.0, lead: 1.0 };
  if (c < 14) return { section: "outro", pad: 0.92, bass: 0.7, arp: 0.68, drums: 0.58, snare: 0, lead: 0.55 };
  return { section: "outro", pad: 0.8, bass: 0, arp: 0.45, drums: 0, snare: 0, lead: 0 };
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** Pick the active Chillsynth / Dreamwave mood from night (0..1) and toxic biome weight (0..1). */
function palette(night: number, toxic: number): MusicMood {
  const n = clamp(night);
  const tx = clamp(toxic);
  if (tx > 0.45) {
    return {
      theme: "toxic",
      bpm: 86,
      padCutoff: 760 + 180 * (1 - n),
      bassCutoff: 360,
      arpCutoff: 1350,
      leadCutoff: 1250,
      padGain: 0.8,
      bassGain: 0.58,
      arpGain: 0.46,
      drumGain: 0.52,
      leadGain: 0.52,
      duck: 0.36,
    };
  }
  const theme: MusicTheme = n >= 0.42 ? "night" : "day";
  return {
    theme,
    bpm: 94 + 3 * n,
    padCutoff: 1450 - 180 * n,
    bassCutoff: 520 + 260 * n,
    arpCutoff: 2150 + 550 * n,
    leadCutoff: 2350 + 450 * n,
    padGain: 0.82 + 0.14 * n,
    bassGain: 0.62 + 0.32 * n,
    arpGain: 0.6 + 0.28 * n,
    drumGain: 0.66 + 0.28 * n,
    leadGain: 0.72 + 0.24 * n,
    duck: 0.36 + 0.16 * n,
  };
}

/** Brief calm breather between musical waves (~6–10 s) so the soundtrack stays rich and present. */
export function silenceDuration(phraseIndex: number): number {
  const k = Math.abs(Math.sin(phraseIndex * 2.17 + 0.7));
  return 6 + k * 4;
}

export function musicMood(night: number, toxic: number): MusicMood {
  const day = palette(night, 0),
    dark = palette(night, 1);
  const k = clamp(toxic);
  for (const key of Object.keys(day) as (keyof MusicMood)[])
    if (key !== "theme") day[key] += (dark[key] - day[key]) * k;
  return { ...day, theme: k > 0.45 ? "toxic" : day.theme };
}
