import { type Chord, type MusicTheme, PROGRESSIONS } from "./chords";

// Bm9, C#m7, Dmaj9, E6/9. Keep the inner voices close through the turnaround.
const bridge = [
  [35, 50, 54, 57, 61, 66],
  [37, 52, 56, 59, 61, 64],
  [38, 50, 54, 57, 61, 64],
  [40, 52, 56, 59, 61, 66],
];
const phrases = [
  [
    [1, 2, 3],
    [4, 3, 2],
    [7, 4, 5],
    [13, 2, 2],
  ],
  [
    [0, 3, 3],
    [3, 2, 2],
    [6, 1, 6],
  ],
  [
    [0, 1, 2],
    [3, 2, 3],
    [6, 4, 3],
    [10, 3, 2],
    [12, 2, 4],
  ],
  [
    [2, 3, 4],
    [7, 1, 2],
    [9, 2, 6],
  ],
  [
    [0, 4, 6],
    [7, 3, 2],
    [10, 2, 3],
    [14, 1, 2],
  ],
  [
    [0, 2, 2],
    [2, 1, 3],
    [6, 0, 7],
  ],
] as const;
export function score(theme: MusicTheme, index: number, wave: number): Chord {
  const prog = PROGRESSIONS[theme];
  const b = bridge[index % 4]!;
  const pad = b.slice(1);
  const middle = index >= 8 && index < 12;
  const chord =
    middle && theme !== "toxic"
      ? { bass: b[0]!, pad, arp: pad.map((n) => n + 12) }
      : prog[(index + (middle ? 2 : wave % 4)) % 4]!;
  const phrase = phrases[(index + wave * 2) % phrases.length]!;
  return { ...chord, lead: phrase.map(([step, key, len]) => [step, chord.arp[key]!, len]) };
}

const grooves = [
  [1, 0, 0.52, 0.77, 0, 0.59, 0, 0.4, 0.9, 0, 0, 0.7, 0.84, 0, 0.48, 0],
  [0.93, 0, 0, 0.68, 0.8, 0, 0.57, 0, 1, 0, 0.47, 0.73, 0, 0.61, 0, 0.41],
  [1, 0, 0.54, 0, 0, 0.68, 0.42, 0, 0.88, 0, 0, 0.53, 0.73, 0, 0, 0],
];
export function bassAt(bar: number, step: number) {
  const line = grooves[bar % 3]!;
  return {
    velocity: line[step]!,
    length: line[step + 1] || step === 15 ? 0.76 : line[step + 2] || step === 14 ? 1.64 : 2.48,
    octave: step === 11 && bar % 3 === 1 ? 12 : 0,
  };
}

export function approach(current: number, target: number, elapsed: number) {
  return current + (target - current) * (1 - Math.exp(-elapsed / 4));
}
