import { release } from "../feel/mix";
import type { SynthBus } from "./synthFx";

// Soft harmonic roll-off before the moving filter. Reuse one wavetable per context.
const tables = new WeakMap<AudioContext, PeriodicWave>();
function analog(ctx: AudioContext, hz: number, cents = 0) {
  let wave = tables.get(ctx);
  if (!wave) {
    const harmonics = Float32Array.from({ length: 25 }, (_, i) => (i ? Math.exp(-i / 10) / i : 0));
    wave = ctx.createPeriodicWave(new Float32Array(25), harmonics);
    tables.set(ctx, wave);
  }
  return new OscillatorNode(ctx, { periodicWave: wave, frequency: hz, detune: cents });
}

function envelope(ctx: AudioContext, t: number, attack: number, hold: number, end: number, peak: number) {
  const g = new GainNode(ctx, { gain: 0.0001 });
  const v = Math.max(0.0002, peak);
  g.gain.setValueAtTime(0.0001, t).linearRampToValueAtTime(v, t + attack);
  g.gain.exponentialRampToValueAtTime(v * 0.63, t + hold).setTargetAtTime(0, t + hold, (end - hold) / 6);
  return g;
}

export function playPadChord(bus: SynthBus, notes: number[], at: number, dur: number, cut: number, gain: number) {
  const { ctx } = bus;
  const end = dur + 2.6;
  const env = envelope(ctx, at, 0.83, dur - 0.32, end, gain * 0.054);
  const a = new BiquadFilterNode(ctx, { Q: 0.5 }),
    b = new BiquadFilterNode(ctx, { Q: -3 });
  for (const f of [a, b])
    f.frequency
      .setValueAtTime(cut * 0.42, at)
      .exponentialRampToValueAtTime(cut, at + dur * 0.47)
      .exponentialRampToValueAtTime(cut * 0.5, at + dur);
  a.connect(b).connect(env).connect(bus.padDuck);
  const wow = new OscillatorNode(ctx, { frequency: 0.24 + Math.random() * 0.11 });
  const amt = new GainNode(ctx, { gain: 3.8 });
  wow.connect(amt);
  for (const [i, hz] of notes.entries())
    for (const sign of [-1, 1]) {
      const o = analog(ctx, hz, sign * (4 + i * 0.7));
      const pan = new StereoPannerNode(ctx, { pan: sign * (0.76 - i * 0.1) });
      amt.connect(o.detune);
      o.connect(pan).connect(a);
      release(o, pan);
      o.start(at + i * 0.013 + Math.random() * 0.009);
      o.stop(at + end);
    }
  release(wow, amt, a, b, env);
  wow.start(at);
  wow.stop(at + end);
}

export function playBassPulse(bus: SynthBus, hz: number, at: number, dur: number, cut: number, gain: number) {
  const { ctx } = bus;
  const env = envelope(ctx, at, 0.024, dur * 0.65, dur + 0.11, gain * 0.52);
  const f = new BiquadFilterNode(ctx, { Q: 1 });
  f.frequency
    .setValueAtTime(cut * 0.53, at)
    .exponentialRampToValueAtTime(cut * 1.25, at + 0.042)
    .exponentialRampToValueAtTime(cut * 0.34, at + dur);
  const sub = new OscillatorNode(ctx, { frequency: hz * 0.5 });
  const body = analog(ctx, hz);
  const level = new GainNode(ctx, { gain: hz < 65 ? 0.35 : 0.7 });
  sub.connect(level).connect(env);
  body.connect(f).connect(env).connect(bus.dry);
  release(body, f, env);
  release(sub, level);
  for (const o of [body, sub]) {
    o.start(at);
    o.stop(at + dur + 0.11);
  }
}

function sends(bus: SynthBus, env: GainNode, atEnd: OscillatorNode, pan: number) {
  const p = new StereoPannerNode(bus.ctx, { pan });
  const d = new GainNode(bus.ctx, { gain: 0.46 });
  const r = new GainNode(bus.ctx, { gain: 0.73 });
  env.connect(p).connect(bus.dry);
  p.connect(d).connect(bus.wet);
  p.connect(r).connect(bus.space);
  release(atEnd, p, d, r, env);
}

export function playArpPluck(
  bus: SynthBus,
  hz: number,
  at: number,
  dur: number,
  cut: number,
  gain: number,
  pan: number,
) {
  const { ctx } = bus;
  const o = new OscillatorNode(ctx, { frequency: hz });
  const fm = new OscillatorNode(ctx, { frequency: hz * 2.002 });
  const depth = new GainNode(ctx, { gain: 0 });
  depth.gain.setValueAtTime(Math.min(cut * 0.24, hz * 0.68), at).exponentialRampToValueAtTime(3, at + 0.25);
  fm.connect(depth).connect(o.frequency);
  const env = envelope(ctx, at, 0.018, 0.075, dur + 0.39, gain * 0.46);
  o.connect(env);
  sends(bus, env, o, pan);
  release(fm, depth);
  o.start(at);
  fm.start(at);
  o.stop(at + dur + 0.39);
  fm.stop(at + dur + 0.39);
}

export function playLeadNote(
  bus: SynthBus,
  hz: number,
  prev: number | null,
  at: number,
  dur: number,
  cut: number,
  gain: number,
) {
  const { ctx } = bus;
  const env = envelope(ctx, at, 0.095, dur * 0.86, dur + 0.53, gain * 0.26);
  const f = new BiquadFilterNode(ctx, { Q: 0.35 });
  f.frequency
    .setValueAtTime(cut * 0.3, at)
    .exponentialRampToValueAtTime(cut * 0.82, at + 0.18)
    .exponentialRampToValueAtTime(cut * 0.35, at + dur);
  f.connect(env);
  const vib = new OscillatorNode(ctx, { frequency: 4.83 });
  const depth = new GainNode(ctx, { gain: 0 });
  depth.gain.setValueAtTime(0, at + 0.12).linearRampToValueAtTime(11, at + 0.54);
  vib.connect(depth);
  for (const sign of [-1, 1]) {
    const o = analog(ctx, hz, sign * 4);
    o.frequency.setValueAtTime(prev ?? hz, at).exponentialRampToValueAtTime(hz, at + 0.074);
    depth.connect(o.detune);
    o.connect(f);
    release(o);
    o.start(at);
    o.stop(at + dur + 0.53);
  }
  sends(bus, env, vib, 0.08);
  release(vib, f, depth);
  vib.start(at);
  vib.stop(at + dur + 0.53);
}
