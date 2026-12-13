import { release } from "../feel/mix";
import type { SynthBus } from "./synthFx";

/**
 * Warm 80s Chillsynth / Dreamwave percussion voices (no assets):
 * - round analog kick that pumps `bus.padDuck` (classic synthwave sidechain)
 * - warm Linndrum-style snare with a soft gated-reverb noise tail
 * - silky analog hi-hat tucked softly into the stereo mix
 */

/** Smoothly duck the synth pads on each kick hit so the chords breathe with the groove. */
export function duckPads(bus: SynthBus, at: number, depth: number) {
  const g = bus.padDuck.gain;
  const floor = Math.max(0.32, 1 - depth);
  g.cancelScheduledValues(at);
  g.setValueAtTime(1, at);
  g.linearRampToValueAtTime(floor, at + 0.018);
  g.exponentialRampToValueAtTime(1, at + 0.28);
}

/** Soft, round 80s analog kick drum (sine pitch drop + gentle transient thump). */
export function playKick(bus: SynthBus, at: number, gain: number, duck = 0.42) {
  const { ctx } = bus;
  if (duck > 0.02) duckPads(bus, at, duck);

  const osc = new OscillatorNode(ctx, { type: "sine", frequency: 128 });
  osc.frequency.setValueAtTime(128, at);
  osc.frequency.exponentialRampToValueAtTime(44, at + 0.065);
  osc.frequency.exponentialRampToValueAtTime(36, at + 0.26);

  const env = new GainNode(ctx, { gain: 0.0001 });
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(Math.max(0.0005, gain), at + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);

  const tone = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 240, Q: 0.8 });
  osc.connect(tone).connect(env).connect(bus.dry);
  osc.start(at);
  release(osc, tone, env);
  osc.stop(at + 0.34);

  // Subtle warm beater click so the pulse reads clearly even on laptop speakers.
  const click = new OscillatorNode(ctx, { type: "triangle", frequency: 260 });
  click.frequency.exponentialRampToValueAtTime(90, at + 0.025);
  const cEnv = new GainNode(ctx, { gain: 0.0001 });
  cEnv.gain.setValueAtTime(Math.max(0.0005, gain * 0.22), at);
  cEnv.gain.exponentialRampToValueAtTime(0.0001, at + 0.03);
  click.connect(cEnv).connect(bus.dry);
  click.start(at);
  release(click, cEnv);
  click.stop(at + 0.04);
}

/** Warm 80s snare: muted drum body + bandpass noise with a classic soft gated-reverb envelope. */
export function playSnare(bus: SynthBus, at: number, gain: number) {
  const { ctx, noise } = bus;

  // Low-mid drum body (190 -> 120 Hz).
  const body = new OscillatorNode(ctx, { type: "triangle", frequency: 192 });
  body.frequency.setValueAtTime(192, at);
  body.frequency.exponentialRampToValueAtTime(118, at + 0.09);
  const bEnv = new GainNode(ctx, { gain: 0.0001 });
  bEnv.gain.setValueAtTime(Math.max(0.0005, gain * 0.55), at);
  bEnv.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
  body.connect(bEnv).connect(bus.dry);
  body.start(at);
  release(body, bEnv);
  body.stop(at + 0.16);

  // Gated-reverb snare tail: filtered white noise held warm then abruptly gated.
  const src = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
  const band = new BiquadFilterNode(ctx, { type: "bandpass", frequency: 1450, Q: 0.75 });
  const shelf = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 3400, Q: 0.6 });
  const nEnv = new GainNode(ctx, { gain: 0.0001 });
  const peak = Math.max(0.0005, gain * 0.42);
  nEnv.gain.setValueAtTime(0.0001, at);
  nEnv.gain.linearRampToValueAtTime(peak, at + 0.008);
  nEnv.gain.setValueAtTime(peak * 0.68, at + 0.13); // gated plateau
  nEnv.gain.exponentialRampToValueAtTime(0.0001, at + 0.24); // gate closes

  const sendWet = new GainNode(ctx, { gain: 0.13 });
  const sendSpace = new GainNode(ctx, { gain: 0.72 });
  src.connect(band).connect(shelf).connect(nEnv);
  nEnv.connect(bus.dry);
  nEnv.connect(sendWet).connect(bus.wet);
  nEnv.connect(sendSpace).connect(bus.space);
  release(src, band, shelf, nEnv, sendWet, sendSpace);
  src.start(at, Math.random() * 0.4, 0.28);
}

/** Silky high-passed analog hi-hat (closed or softly accented). */
export function playHat(bus: SynthBus, at: number, gain: number, accent = false) {
  const { ctx, noise } = bus;
  const dur = accent ? 0.11 : 0.045;
  const src = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
  const hp = new BiquadFilterNode(ctx, { type: "highpass", frequency: 6200, Q: 0.9 });
  const lp = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 10500, Q: 0.5 });
  const env = new GainNode(ctx, { gain: 0.0001 });
  env.gain.setValueAtTime(Math.max(0.0005, gain), at);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur);

  const pan = new StereoPannerNode(ctx, { pan: accent ? 0.22 : -0.18 });
  src.connect(hp).connect(lp).connect(env).connect(pan).connect(bus.dry);
  release(src, hp, lp, env, pan);
  src.start(at, Math.random() * 0.5, dur + 0.03);
}

export function swell(bus: SynthBus, at: number, dur: number) {
  const src = new AudioBufferSourceNode(bus.ctx, { buffer: bus.noise, loop: true });
  const f = new BiquadFilterNode(bus.ctx, { type: "bandpass", Q: 0.65 });
  f.frequency.setValueAtTime(430, at).exponentialRampToValueAtTime(3700, at + dur);
  const g = new GainNode(bus.ctx, { gain: 0.0001 });
  g.gain
    .setValueAtTime(0.0001, at)
    .linearRampToValueAtTime(0.04, at + dur - 0.08)
    .linearRampToValueAtTime(0, at + dur);
  src.connect(f).connect(g).connect(bus.space);
  g.connect(bus.dry);
  release(src, f, g);
  src.start(at);
  src.stop(at + dur);
}
