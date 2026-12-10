/**
 * Musical theory, Chillsynth / Dreamwave progressions and section arrangement for the procedural soundtrack.
 * Inspired by nostalgic 90–97 BPM analog Dreamwave (warm Maj7/Min9 voicings, sidechained pads, soft 80s groove
 * and gliding synth leads). Pure data and math (no Web Audio / DOM) so it is deterministic and unit-testable.
 */

export type MusicTheme = "day" | "night" | "toxic";
export type MusicSection = "intro" | "groove" | "peak" | "outro";

export interface Chord {
  /** Bass root note (MIDI). */
  bass: number;
  /** Warm analog pad voicing (MIDI notes). */
  pad: readonly number[];
  /** Arpeggio pitch pool (MIDI notes). */
  arp: readonly number[];
  /** Nostalgic lead motif notes over this chord (MIDI, 0 = rest). */
  lead: readonly number[];
}

export interface MusicMood {
  theme: MusicTheme;
  /** Beats per minute (1 chord = 8 beats = 16 eighth-notes). */
  bpm: number;
  padCutoff: number;
  bassCutoff: number;
  arpCutoff: number;
  leadCutoff: number;
  /** Relative layer levels (0..1, scaled by section and master music level). */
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

/**
 * Three original Chillsynth / Dreamwave progressions:
 * - night: dreamy F#m9 -> Dmaj7 -> Amaj7 -> Eadd9 (~96 BPM, lush nostalgic orbit vibe)
 * - day:   sunlit Dmaj7 -> Aadd9 -> F#m9 -> E6/9 (~90 BPM, warm bright horizon)
 * - toxic: brooding Em9 -> Cmaj7#11 -> Am9 -> Bsus4 (~84 BPM, hazy half-time)
 */
export const PROGRESSIONS: Record<MusicTheme, readonly Chord[]> = {
  night: [
    { bass: 42, pad: [54, 57, 61, 64, 68], arp: [66, 69, 73, 76, 80, 73], lead: [73, 76, 78, 76] }, // F#m9
    { bass: 38, pad: [50, 54, 57, 61, 64], arp: [62, 66, 69, 73, 76, 69], lead: [73, 71, 69, 73] }, // Dmaj7
    { bass: 45, pad: [52, 57, 61, 64, 68], arp: [69, 73, 76, 80, 81, 76], lead: [76, 78, 80, 76] }, // Amaj7
    { bass: 40, pad: [52, 56, 59, 61, 66], arp: [64, 68, 71, 73, 78, 71], lead: [71, 73, 68, 71] }, // Eadd9
  ],
  day: [
    { bass: 38, pad: [50, 54, 57, 61, 66], arp: [66, 69, 73, 76, 78, 73], lead: [78, 76, 73, 76] }, // Dmaj7
    { bass: 45, pad: [52, 57, 59, 61, 64], arp: [69, 71, 73, 76, 81, 76], lead: [73, 76, 81, 76] }, // Aadd9
    { bass: 42, pad: [54, 57, 61, 64, 68], arp: [66, 69, 73, 76, 78, 73], lead: [73, 71, 69, 71] }, // F#m9
    { bass: 40, pad: [52, 56, 59, 61, 66], arp: [64, 68, 71, 73, 76, 71], lead: [73, 71, 68, 66] }, // E6/9
  ],
  toxic: [
    { bass: 40, pad: [52, 55, 59, 62, 66], arp: [64, 67, 71, 74, 78, 71], lead: [71, 74, 71, 67] }, // Em9
    { bass: 36, pad: [48, 55, 59, 64, 66], arp: [60, 64, 66, 71, 76, 66], lead: [71, 66, 64, 66] }, // Cmaj7#11
    { bass: 45, pad: [52, 57, 60, 64, 71], arp: [69, 72, 76, 79, 83, 76], lead: [76, 74, 72, 71] }, // Am9
    { bass: 35, pad: [47, 54, 59, 64, 66], arp: [59, 64, 66, 71, 76, 66], lead: [66, 71, 66, 64] }, // Bsus4
  ],
};

/** Driving 16-step eighth-note chillsynth bass velocity pattern (8 beats per chord). */
export const BASS_PATTERN: readonly number[] = [
  1.0, 0.55, 0.78, 0.52, 0.94, 0.55, 0.8, 0.62, 0.96, 0.55, 0.78, 0.56, 0.9, 0.54, 0.82, 0.66,
];

/** Classic 80s chillsynth drum step patterns over 16 eighth-notes (2 bars of 4/4). */
export const DRUM_PATTERNS = {
  kick: [1, 0, 0, 0, 0.92, 0, 0, 0.35, 1, 0, 0, 0, 0.92, 0, 0.4, 0] as readonly number[],
  snare: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0] as readonly number[],
  hat: [
    0.55, 0.35, 0.65, 0.4, 0.55, 0.35, 0.72, 0.45, 0.55, 0.35, 0.65, 0.4, 0.55, 0.4, 0.75, 0.5,
  ] as readonly number[],
};

/** Arpeggio trigger mask over 16 eighth-notes. */
export const ARP_MASK: Record<MusicTheme, readonly number[]> = {
  day: [0.8, 0, 0.5, 0, 0.65, 0, 0.45, 0, 0.75, 0, 0.5, 0, 0.7, 0, 0.55, 0],
  night: [0.85, 0, 0.62, 0.48, 0, 0.72, 0, 0.52, 0.82, 0, 0.6, 0.45, 0.74, 0, 0.64, 0],
  toxic: [0.7, 0, 0, 0, 0.55, 0, 0, 0, 0.68, 0, 0, 0.45, 0, 0, 0.4, 0],
};

/** Lead note trigger steps inside each 16-step chord (long breathing melodic phrases). */
export const LEAD_STEPS: readonly number[] = [0, 4, 8, 12];

/** Full musical wave: 4 cycles × 4 chords = 16 chords (~80 s), followed by a calm breathing pause. */
export const PHRASE_CHORDS = 16;

/** Map chord index (0..15) to an evolving song section: intro → groove → peak (with lead) → outro. */
export function sectionOf(chordIndex: number): SectionMix {
  const c = ((chordIndex % PHRASE_CHORDS) + PHRASE_CHORDS) % PHRASE_CHORDS;
  if (c < 4) return { section: "intro", pad: 0.9, bass: 0.55 + c * 0.1, arp: 0.6, drums: 0, snare: 0, lead: 0 };
  if (c < 8) return { section: "groove", pad: 1.0, bass: 1.0, arp: 0.9, drums: 0.9, snare: 0.85, lead: 0 };
  if (c < 12) return { section: "peak", pad: 1.0, bass: 1.0, arp: 0.78, drums: 1.0, snare: 1.0, lead: 1.0 };
  if (c < 14) return { section: "outro", pad: 0.92, bass: 0.68, arp: 0.65, drums: 0.55, snare: 0, lead: 0.5 };
  return { section: "outro", pad: 0.78, bass: 0, arp: 0.42, drums: 0, snare: 0, lead: 0 };
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** Pick the active Chillsynth / Dreamwave mood from night (0..1) and toxic biome weight (0..1). */
export function musicMood(night: number, toxic: number): MusicMood {
  const n = clamp(night);
  const tx = clamp(toxic);
  if (tx > 0.45) {
    return {
      theme: "toxic",
      bpm: 84,
      padCutoff: 640 + 160 * (1 - n),
      bassCutoff: 300,
      arpCutoff: 1150,
      leadCutoff: 1050,
      padGain: 0.74,
      bassGain: 0.48,
      arpGain: 0.36,
      drumGain: 0.42,
      leadGain: 0.42,
      duck: 0.34,
    };
  }
  const theme: MusicTheme = n >= 0.42 ? "night" : "day";
  return {
    theme,
    bpm: 90 + 6 * n, // 90 BPM sunlit day -> 96 BPM nostalgic dreamwave night
    padCutoff: 1220 - 240 * n,
    bassCutoff: 420 + 240 * n,
    arpCutoff: 1750 + 500 * n,
    leadCutoff: 1850 + 450 * n,
    padGain: 0.74 + 0.16 * n,
    bassGain: 0.42 + 0.44 * n,
    arpGain: 0.48 + 0.32 * n,
    drumGain: 0.48 + 0.38 * n,
    leadGain: 0.55 + 0.35 * n,
    duck: 0.32 + 0.18 * n,
  };
}

/** Calm silent breather between musical waves (~14–22 s) so wind and factory sounds shine through. */
export function silenceDuration(phraseIndex: number): number {
  const k = Math.abs(Math.sin(phraseIndex * 2.17 + 0.7));
  return 14 + k * 8;
}
