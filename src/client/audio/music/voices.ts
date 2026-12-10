import type { SynthBus } from "./synthFx";

/**
 * Four classic analog Chillsynth / Dreamwave synth voices:
 * Juno pad (with slow tape pitch drift), pulsing 80s bass, glassy stereo arp pluck and gliding Dreamwave lead.
 */

/** Warm Juno-60 / Dreamwave pad chord routed through `bus.padDuck` with slow tape-chorus drift. */
export function playPadChord(
  bus: SynthBus,
  freqs: readonly number[],
  at: number,
  dur: number,
  cutoff: number,
  gain: number,
) {
  const { ctx } = bus;
  const filter = new BiquadFilterNode(ctx, { type: "lowpass", frequency: Math.max(180, cutoff * 0.45), Q: 1.5 });
  filter.frequency.exponentialRampToValueAtTime(Math.max(260, cutoff), at + dur * 0.42);
  filter.frequency.exponentialRampToValueAtTime(Math.max(160, cutoff * 0.38), at + dur + 1.8);

  const env = new GainNode(ctx, { gain: 0.0001 });
  const peak = Math.max(0.0005, gain / Math.max(1, freqs.length * 1.45));
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(peak, at + Math.min(1.2, dur * 0.28));
  env.gain.setValueAtTime(peak * 0.88, at + dur * 0.84);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur + 2.0);
  filter.connect(env).connect(bus.padDuck);

  const stopAt = at + dur + 2.15;
  const wow = new OscillatorNode(ctx, { type: "sine", frequency: 0.35 });
  const wowAmt = new GainNode(ctx, { gain: 4.5 }); // gentle analog tape pitch drift (cents)
  wow.connect(wowAmt);
  wow.start(at);
  wow.stop(stopAt);
  for (const f of freqs) {
    for (const detune of [-8.5, 8.5]) {
      const o = new OscillatorNode(ctx, { type: "sawtooth", frequency: f, detune });
      wowAmt.connect(o.detune);
      o.connect(filter);
      o.start(at);
      o.stop(stopAt);
    }
  }
}

/** Classic 80s pulsing Chillsynth bass: detuned sawtooth + sub-octave triangle with punchy filter envelope. */
export function playBassPulse(bus: SynthBus, freq: number, at: number, dur: number, cutoff: number, gain: number) {
  const { ctx } = bus;
  const filter = new BiquadFilterNode(ctx, { type: "lowpass", frequency: Math.max(180, cutoff), Q: 2.3 });
  filter.frequency.setValueAtTime(Math.max(240, cutoff * 1.4), at);
  filter.frequency.exponentialRampToValueAtTime(Math.max(115, cutoff * 0.32), at + Math.min(0.22, dur));

  const env = new GainNode(ctx, { gain: 0.0001 });
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(Math.max(0.0005, gain), at + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.05);
  filter.connect(env).connect(bus.dry);

  const stopAt = at + dur + 0.08;
  for (const [type, mult, detune] of [
    ["sawtooth", 1, -5.5],
    ["sawtooth", 1, 5.5],
    ["triangle", 0.5, 0],
  ] as const) {
    const o = new OscillatorNode(ctx, { type, frequency: freq * mult, detune });
    o.connect(filter);
    o.start(at);
    o.stop(stopAt);
  }
}

/** Dreamy glassy analog arpeggio pluck into the stereo ping-pong delay. */
export function playArpPluck(
  bus: SynthBus,
  freq: number,
  at: number,
  dur: number,
  cutoff: number,
  gain: number,
  pan: number,
) {
  const { ctx } = bus;
  const filter = new BiquadFilterNode(ctx, { type: "lowpass", frequency: Math.max(400, cutoff), Q: 3.0 });
  filter.frequency.setValueAtTime(Math.max(500, cutoff * 1.55), at);
  filter.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.25), at + Math.min(0.3, dur));

  const env = new GainNode(ctx, { gain: 0.0001 });
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(Math.max(0.0005, gain), at + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.15);

  const panner = new StereoPannerNode(ctx, { pan });
  const sendWet = new GainNode(ctx, { gain: 0.7 });
  filter.connect(env).connect(panner);
  panner.connect(bus.dry);
  panner.connect(sendWet).connect(bus.wet);

  const stopAt = at + dur + 0.18;
  const a = new OscillatorNode(ctx, { type: "sawtooth", frequency: freq, detune: -4 });
  const b = new OscillatorNode(ctx, { type: "triangle", frequency: freq * 2, detune: 4 });
  const bGain = new GainNode(ctx, { gain: 0.28 });
  a.connect(filter);
  b.connect(bGain).connect(filter);
  a.start(at);
  b.start(at);
  a.stop(stopAt);
  b.stop(stopAt);
}

/** Nostalgic Dreamwave synth lead: warm saw+tri pair with portamento glide, gentle vibrato and stereo delay. */
export function playLeadNote(
  bus: SynthBus,
  freq: number,
  prevFreq: number | null,
  at: number,
  dur: number,
  cutoff: number,
  gain: number,
) {
  const { ctx } = bus;
  const filter = new BiquadFilterNode(ctx, { type: "lowpass", frequency: Math.max(400, cutoff * 0.65), Q: 2.2 });
  filter.frequency.exponentialRampToValueAtTime(Math.max(550, cutoff), at + 0.16);
  filter.frequency.exponentialRampToValueAtTime(Math.max(320, cutoff * 0.45), at + dur + 0.35);

  const env = new GainNode(ctx, { gain: 0.0001 });
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(Math.max(0.0005, gain), at + 0.045);
  env.gain.setValueAtTime(Math.max(0.0005, gain * 0.78), at + dur * 0.75);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.42);

  const sendWet = new GainNode(ctx, { gain: 0.85 });
  filter.connect(env);
  env.connect(bus.dry);
  env.connect(sendWet).connect(bus.wet);

  const stopAt = at + dur + 0.48;
  const vib = new OscillatorNode(ctx, { type: "sine", frequency: 5.2 });
  const vibAmt = new GainNode(ctx, { gain: 9 });
  vib.connect(vibAmt);
  vib.start(at + 0.14);
  vib.stop(stopAt);

  for (const [type, detune] of [
    ["sawtooth", -6],
    ["triangle", 6],
  ] as const) {
    const o = new OscillatorNode(ctx, { type, frequency: prevFreq ?? freq, detune });
    if (prevFreq) {
      o.frequency.setValueAtTime(prevFreq, at);
      o.frequency.exponentialRampToValueAtTime(freq, at + 0.075);
    }
    vibAmt.connect(o.detune);
    o.connect(filter);
    o.start(at);
    o.stop(stopAt);
  }
}
