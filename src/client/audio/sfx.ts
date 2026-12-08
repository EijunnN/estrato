import type { Audio } from "./Audio";

/** Procedural sound recipes built on Audio's tone/burst voices. */

export type Pos = { x: number; y: number; z: number };
export type WoodSound = "chop" | "crack" | "fall";
export type UiSound = "open" | "close" | "hover" | "click" | "error" | "done" | "build" | "mark" | "scan";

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
  } else if (kind === "build") {
    a.burst({ type: "lowpass", freq: 300, dur: 0.35, gain: 0.3 });
    a.burst({ type: "bandpass", freq: 1200, dur: 0.2, gain: 0.12, q: 1.5 });
    T(140, 0.3, 0.06, 0, "triangle");
  } else if (kind === "scan") {
    // Sonar: a falling sweep and two fading echoes.
    a.burst({ type: "bandpass", freq: 2400, q: 6, dur: 0.9, gain: 0.05, sweepTo: 500 });
    for (let i = 0; i < 3; i++) T(1180, 0.35, 0.045 / (1 + i * 1.6), i * 0.32);
  } else {
    T(1760, 0.09, 0.04);
    T(2640, 0.14, 0.03, 0.07);
  }
}
