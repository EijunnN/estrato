import type { Audio } from "../audio/Audio";
import { release } from "../audio/feel/mix";

type Pos = { x: number; y: number; z: number };

/** Orbital Control's radio: a squelch of static and two short carrier beeps (procedural, no assets). */
export function radioPulse(audio: Audio) {
  audio.burst({ type: "bandpass", freq: 2600, q: 2.5, dur: 0.16, gain: 0.07, attack: 0.01 });
  audio.tone(1180, 0.07, 0.035, "square", undefined, 0.12);
  audio.tone(1580, 0.09, 0.03, "square", undefined, 0.22);
  audio.burst({ type: "highpass", freq: 3800, dur: 0.06, gain: 0.03 }, 0.34);
}

/**
 * A phase launch at `pos`: an electromagnetic charge winding up (1.2 s), the thrust breaking loose with a deep
 * rumble, and a harmonic chord confirming orbit a few seconds later.
 */
export function launchSound(audio: Audio, pos: Pos) {
  const bus = audio.bus();
  if (bus) {
    const { ctx, master } = bus;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(70, t);
    o.frequency.exponentialRampToValueAtTime(620, t + 1.25);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(3200, t + 1.25);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 1.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.35);
    o.connect(f).connect(g).connect(master);
    o.start(t);
    release(o, f, g);
    o.stop(t + 1.4);
  }
  // Thrust: a crack, then a long low roar fading as the capsule climbs.
  audio.burst({ type: "lowpass", freq: 900, sweepTo: 120, dur: 1.6, gain: 0.7, attack: 0.01, pos }, 1.2);
  audio.burst({ type: "lowpass", freq: 260, sweepTo: 60, dur: 4.6, gain: 0.45, attack: 0.2 }, 1.25);
  audio.burst({ type: "highpass", freq: 2600, dur: 0.25, gain: 0.25, pos }, 1.2);
  // Orbit confirmed: an open fifth and its octave.
  for (const [i, f] of [220, 330, 440, 660].entries())
    audio.tone(f, 2.6, 0.045 - i * 0.006, "sine", undefined, 5.6 + i * 0.12);
}
