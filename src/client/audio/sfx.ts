import type { Audio } from "./Audio";

/** Procedural sound recipes built on Audio's tone/burst voices. */

export type Pos = { x: number; y: number; z: number };
export type WoodSound = "chop" | "crack" | "fall";
export type UiSound = "open" | "close" | "hover" | "click" | "error" | "done" | "mark" | "scan" | "unlock";
export type GearSound = "build" | "dismantle" | "link";

/** `fn` after `ms` (bursts have no delay of their own). */
const later = (ms: number, fn: () => void) => setTimeout(fn, ms);

export function gearSound(a: Audio, kind: GearSound, pos?: Pos) {
  if (kind === "build") {
    // Heavy anchoring: a deep thud, the clang of steel feet biting, a short hydraulic sigh.
    a.burst({ type: "lowpass", freq: 180, sweepTo: 55, dur: 0.55, gain: 0.6, q: 0.9, pos });
    a.burst({ type: "bandpass", freq: 2600, q: 4, dur: 0.16, gain: 0.1, pos });
    a.tone(196, 0.7, 0.07, "triangle", pos);
    a.tone(196 * 2.41, 0.45, 0.03, "sine", pos);
    a.tone(148, 0.5, 0.05, "triangle", pos, 0.17);
    later(170, () => a.burst({ type: "lowpass", freq: 260, dur: 0.25, gain: 0.25, pos }));
    later(260, () => a.burst({ type: "highpass", freq: 3800, sweepTo: 1700, dur: 0.5, gain: 0.05, attack: 0.06, pos }));
  } else if (kind === "dismantle") {
    // Unlatching: a release hiss, clanks stepping down, the frame settling.
    a.burst({ type: "highpass", freq: 3000, sweepTo: 1400, dur: 0.3, gain: 0.05, attack: 0.02, pos });
    a.burst({ type: "bandpass", freq: 1900, sweepTo: 420, q: 3, dur: 0.55, gain: 0.08, pos });
    for (let i = 0; i < 3; i++) a.tone(520 / (1 + i * 0.35), 0.22, 0.05, "triangle", pos, 0.06 + i * 0.11);
    later(340, () => a.burst({ type: "lowpass", freq: 220, sweepTo: 70, dur: 0.4, gain: 0.4, pos }));
  } else {
    // A small mechanical latch: two clicks and a dull knock.
    a.burst({ type: "bandpass", freq: 3200, q: 3, dur: 0.03, gain: 0.12, pos });
    a.tone(1900, 0.025, 0.018, "square", pos);
    a.tone(1350, 0.03, 0.014, "square", pos, 0.055);
    later(55, () => a.burst({ type: "lowpass", freq: 480, dur: 0.07, gain: 0.1, pos }));
  }
}

export function woodSound(a: Audio, kind: WoodSound, pos?: Pos) {
  if (kind === "chop") {
    a.burst({ type: "bandpass", freq: 700, q: 3, dur: 0.12, gain: 0.35, pos });
    a.tone(190, 0.09, 0.08, "triangle", pos);
  } else if (kind === "crack") {
    for (let i = 0; i < 5; i++)
      setTimeout(() => a.burst({ type: "highpass", freq: 2500, dur: 0.05, gain: 0.14, pos }), i * 90);
    a.burst({ type: "lowpass", freq: 400, dur: 1.2, gain: 0.15, sweepTo: 150, pos });
  } else a.burst({ type: "lowpass", freq: 220, dur: 0.7, gain: 0.7, sweepTo: 60, pos });
}

export function uiSound(a: Audio, kind: UiSound) {
  const T = (f: number, d: number, g: number, delay = 0, w: OscillatorType = "sine") =>
    a.tone(f, d, g, w, undefined, delay);
  if (kind === "open") {
    T(520, 0.08, 0.035, 0, "triangle");
    T(780, 0.1, 0.035, 0.05, "triangle");
    T(1170, 0.16, 0.03, 0.1);
    a.burst({ type: "bandpass", freq: 4200, dur: 0.22, gain: 0.03, q: 2, sweepTo: 900 });
  } else if (kind === "close") {
    T(900, 0.08, 0.03, 0, "triangle");
    T(560, 0.12, 0.03, 0.05, "triangle");
  } else if (kind === "hover") T(2400, 0.025, 0.008);
  else if (kind === "click") T(1500, 0.05, 0.03, 0, "square");
  else if (kind === "error") {
    T(220, 0.12, 0.05, 0, "sawtooth");
    T(180, 0.16, 0.05, 0.08, "sawtooth");
  } else if (kind === "done") {
    T(660, 0.1, 0.04);
    T(990, 0.1, 0.04, 0.08);
    T(1320, 0.2, 0.035, 0.16);
  } else if (kind === "scan") {
    // Sonar: a falling sweep and two fading echoes.
    a.burst({ type: "bandpass", freq: 2400, q: 6, dur: 0.9, gain: 0.05, sweepTo: 500 });
    for (let i = 0; i < 3; i++) T(1180, 0.35, 0.045 / (1 + i * 1.6), i * 0.32);
  } else if (kind === "unlock") {
    // Achievement: a rising C-major arpeggio over a held bass, then the full chord with a shimmer.
    T(130.8, 1.6, 0.05, 0, "triangle");
    for (const [i, f] of [523.3, 659.3, 784, 1046.5].entries()) T(f, 0.5, 0.04, i * 0.11, "triangle");
    for (const f of [523.3, 659.3, 784, 1046.5, 1568]) T(f, 1.4, 0.022, 0.5);
    a.burst({ type: "highpass", freq: 6000, dur: 1.2, gain: 0.02, attack: 0.3 });
  } else {
    T(1760, 0.09, 0.04);
    T(2640, 0.14, 0.03, 0.07);
  }
}
