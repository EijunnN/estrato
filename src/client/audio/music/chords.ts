/**
 * Musical theory, progressions and breathing schedule for the procedural Synthwave / Space-Synth soundtrack.
 * Pure data and math (no Web Audio / DOM) so it is deterministic and unit-testable.
 */

export type MusicTheme = "day" | "night" | "toxic";

export interface Chord {
  /** Bass root note (MIDI). */
  bass: number;
  /** Warm analog pad voicing (MIDI notes). */
  pad: readonly number[];
  /** Arpeggio / glassy pluck pitch pool (MIDI notes). */
  arp: readonly number[];
}

export interface MusicMood {
  theme: MusicTheme;
  /** Beats per minute (one chord = 8 beats, one arp step = 1/2 beat). */
  bpm: number;
  /** Base lowpass cutoff for pads (Hz). */
  padCutoff: number;
  /** Base lowpass cutoff for bass pulse (Hz). */
  bassCutoff: number;
  /** Base lowpass cutoff for arpeggio plucks (Hz). */
  arpCutoff: number;
  /** Relative layer levels (0..1, scaled by the music master level). */
  padGain: number;
  bassGain: number;
  arpGain: number;
}

/** Convert a MIDI note number (A4 = 69 -> 440 Hz) to frequency in Hz. */
export const midiHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/**
 * Three synthwave progressions with Maj7 / Min9 / Sus2 color:
 * - day: warm, hopeful Satisfactory / Tycho horizon (Am9 -> Fmaj7 -> Cmaj9 -> G6)
 * - night: nostalgic Home - Resonance / Blade Runner orbit (Dm9 -> Bbmaj7 -> Fmaj7 -> Csus2)
 * - toxic: deep moody synth drone over alien haze (Em9 -> Cmaj7#11 -> Am9 -> Bsus4)
 */
export const PROGRESSIONS: Record<MusicTheme, readonly Chord[]> = {
  day: [
    { bass: 45, pad: [57, 60, 64, 67, 71], arp: [69, 72, 76, 79, 83, 76] }, // Am9
    { bass: 41, pad: [53, 57, 60, 64, 69], arp: [65, 69, 72, 76, 81, 72] }, // Fmaj7
    { bass: 48, pad: [55, 60, 64, 67, 74], arp: [72, 76, 79, 83, 86, 79] }, // Cmaj9
    { bass: 43, pad: [55, 59, 62, 64, 69], arp: [67, 71, 74, 76, 81, 74] }, // G6/9
  ],
  night: [
    { bass: 38, pad: [50, 53, 57, 60, 64], arp: [62, 65, 69, 72, 76, 69] }, // Dm9
    { bass: 34, pad: [46, 53, 57, 58, 62], arp: [58, 62, 65, 69, 74, 65] }, // Bbmaj7
    { bass: 41, pad: [53, 57, 60, 64, 67], arp: [65, 69, 72, 76, 79, 72] }, // Fmaj9
    { bass: 36, pad: [48, 55, 58, 62, 67], arp: [60, 62, 67, 72, 74, 67] }, // Csus2/9
  ],
  toxic: [
    { bass: 40, pad: [52, 55, 59, 62, 66], arp: [64, 67, 71, 74, 78, 71] }, // Em9
    { bass: 36, pad: [48, 55, 59, 64, 66], arp: [60, 64, 66, 71, 76, 66] }, // Cmaj7#11
    { bass: 45, pad: [52, 57, 60, 64, 71], arp: [69, 72, 76, 79, 83, 76] }, // Am9
    { bass: 35, pad: [47, 54, 59, 64, 66], arp: [59, 64, 66, 71, 76, 66] }, // Bsus4
  ],
};

/** Classic 16-step eighth-note synthwave bass velocity pattern (8 beats per chord). */
export const BASS_PATTERN: readonly number[] = [
  1.0, 0.45, 0.72, 0.45, 0.92, 0.45, 0.75, 0.55, 0.95, 0.45, 0.72, 0.5, 0.88, 0.48, 0.76, 0.6,
];

/** Sparse, hypnotic arpeggio trigger mask over 16 eighth-note steps (0 = rest, >0 = velocity). */
export const ARP_MASK: Record<MusicTheme, readonly number[]> = {
  day: [0.8, 0, 0, 0.55, 0, 0, 0.7, 0, 0, 0.5, 0, 0, 0.75, 0, 0.45, 0],
  night: [0.85, 0, 0.6, 0.45, 0, 0.7, 0, 0.5, 0.8, 0, 0.58, 0, 0.72, 0.45, 0.62, 0],
  toxic: [0.7, 0, 0, 0, 0.5, 0, 0, 0, 0.65, 0, 0, 0.45, 0, 0, 0, 0],
};

const clamp = (v: number) => Math.max(0, Math.min(1, v));

/**
 * Pick the active synthwave mood from night factor (0..1) and toxic biome weight (0..1).
 * Night leans deeper into classic pulsing bass + shimmering arps; day stays airy and bright.
 */
export function musicMood(night: number, toxic: number): MusicMood {
  const n = clamp(night);
  const tx = clamp(toxic);
  if (tx > 0.45) {
    return {
      theme: "toxic",
      bpm: 74,
      padCutoff: 620 + 180 * (1 - n),
      bassCutoff: 280,
      arpCutoff: 1150,
      padGain: 0.72,
      bassGain: 0.32,
      arpGain: 0.35,
    };
  }
  const theme: MusicTheme = n >= 0.45 ? "night" : "day";
  return {
    theme,
    bpm: 78 + 8 * n,
    padCutoff: 1180 - 300 * n,
    bassCutoff: 340 + 260 * n,
    arpCutoff: 1750 + 550 * n,
    padGain: 0.68 + 0.16 * n,
    bassGain: 0.22 + 0.58 * n,
    arpGain: 0.44 + 0.38 * n,
  };
}

/**
 * Phrase breathing schedule: plays 2 full chord cycles (8 chords = 128 eighth-notes, ~45–50 s),
 * then pauses for a natural silent breather (~18–26 s) so the factory and wind can breathe.
 */
export const PHRASE_CHORDS = 8;

export function silenceDuration(phraseIndex: number): number {
  const k = Math.abs(Math.sin(phraseIndex * 2.17 + 0.7));
  return 16 + k * 12;
}
