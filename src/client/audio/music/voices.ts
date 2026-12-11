import type { SynthBus } from "./synthFx";

/**
 * Four lush analog Chillsynth / Dreamwave synth voices:
 * stereo-wide Juno pad (tape pitch drift + space hall), rolling 80s bass, shimmering arp and gliding Dreamwave lead.
 */

/** Wide Juno-60 / Dreamwave pad chord: stereo-panned detuned saws + warm sub into `bus.padDuck` & space reverb. */
export function playPadChord(
  bus: SynthBus,
  freqs: readonly number[],
  at: number,
  dur: number,
  cutoff: number,
  gain: number,
) {
  const { ctx } = bus;
  const filter = new BiquadFilterNode(ctx, { type: "lowpass", frequency: Math.max(220, cutoff * 0.48), Q: 1.4 });
  filter.frequency.exponentialRampToValueAtTime(Math.max(320, cutoff), at + dur * 0.38);
  filter.frequency.exponentialRampToValueAtTime(Math.max(200, cutoff * 0.42), at + dur + 1.8);

  const env = new GainNode(ctx, { gain: 0.0001 });
  const peak = Math.max(0.0005, gain / Math.max(1, freqs.length * 1.3));
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(peak, at + Math.min(1.0, dur * 0.24));
  env.gain.setValueAtTime(peak * 0.9, at + dur * 0.85);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur + 2.0);
  filter.connect(env).connect(bus.padDuck);

  const stopAt = at + dur + 2.15;
  const wow = new OscillatorNode(ctx, { type: "sine", frequency: 0.38 });
  const wowAmt = new GainNode(ctx, { gain: 5.5 }); // warm analog tape pitch drift (cents)
  wow.connect(wowAmt);
  wow.start(at);
  wow.stop(stopAt);
  const panL = new StereoPannerNode(ctx, { pan: -0.52 });
  const panR = new StereoPannerNode(ctx, { pan: 0.52 });
  panL.connect(filter);
  panR.connect(filter);
  for (const f of freqs) {
    for (const [detune, pan] of [
      [-9, panL],
      [9, panR],
    ] as const) {
      const o = new OscillatorNode(ctx, { type: "sawtooth", frequency: f, detune });
      wowAmt.connect(o.detune);
      o.connect(pan);
      o.start(at);
      o.stop(stopAt);
    }
  }
}

/** Rolling 80s Chillsynth bass: detuned sawtooth + deep sub-octave triangle with punchy filter envelope. */
export function playBassPulse(bus: SynthBus, freq: number, at: number, dur: number, cutoff: number, gain: number) {
  const { ctx } = bus;
  const filter = new BiquadFilterNode(ctx, { type: "lowpass", frequency: Math.max(200, cutoff), Q: 2.2 });
  filter.frequency.setValueAtTime(Math.max(280, cutoff * 1.45), at);
  filter.frequency.exponentialRampToValueAtTime(Math.max(130, cutoff * 0.34), at + Math.min(0.22, dur));

  const env = new GainNode(ctx, { gain: 0.0001 });
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(Math.max(0.0005, gain), at + 0.009);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.05);
  filter.connect(env).connect(bus.dry);

  const stopAt = at + dur + 0.08;
  for (const [type, mult, detune] of [
    ["sawtooth", 1, -6],
    ["sawtooth", 1, 6],
    ["triangle", 0.5, 0],
  ] as const) {
    const o = new OscillatorNode(ctx, { type, frequency: freq * mult, detune });
    o.connect(filter);
    o.start(at);
    o.stop(stopAt);
  }
}

/** Shimmering stereo analog arpeggio pluck routed into both space reverb and ping-pong delay. */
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
  const filter = new BiquadFilterNode(ctx, { type: "lowpass", frequency: Math.max(480, cutoff), Q: 2.8 });
  filter.frequency.setValueAtTime(Math.max(600, cutoff * 1.6), at);
  filter.frequency.exponentialRampToValueAtTime(Math.max(280, cutoff * 0.28), at + Math.min(0.28, dur));

  const env = new GainNode(ctx, { gain: 0.0001 });
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(Math.max(0.0005, gain), at + 0.007);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.16);

  const panner = new StereoPannerNode(ctx, { pan });
  const sendWet = new GainNode(ctx, { gain: 0.65 });
  const sendSpace = new GainNode(ctx, { gain: 0.55 });
  filter.connect(env).connect(panner);
  panner.connect(bus.dry);
  panner.connect(sendWet).connect(bus.wet);
  panner.connect(sendSpace).connect(bus.space);

  const stopAt = at + dur + 0.19;
  const a = new OscillatorNode(ctx, { type: "sawtooth", frequency: freq, detune: -4.5 });
  const b = new OscillatorNode(ctx, { type: "triangle", frequency: freq * 2, detune: 4.5 });
  const bGain = new GainNode(ctx, { gain: 0.34 });
  a.connect(filter);
  b.connect(bGain).connect(filter);
  a.start(at);
  b.start(at);
  a.stop(stopAt);
  b.stop(stopAt);
}

/** Nostalgic Dreamwave brass-bell synth lead: warm saws + shimmer octave, 65 ms glide, vibrato, reverb + delay. */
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
  const filter = new BiquadFilterNode(ctx, { type: "lowpass", frequency: Math.max(500, cutoff * 0.6), Q: 2.3 });
  filter.frequency.exponentialRampToValueAtTime(Math.max(700, cutoff), at + 0.12);
  filter.frequency.exponentialRampToValueAtTime(Math.max(380, cutoff * 0.45), at + dur + 0.38);

  const env = new GainNode(ctx, { gain: 0.0001 });
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(Math.max(0.0005, gain), at + 0.035);
  env.gain.setValueAtTime(Math.max(0.0005, gain * 0.8), at + dur * 0.78);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.45);

  const sendWet = new GainNode(ctx, { gain: 0.75 });
  const sendSpace = new GainNode(ctx, { gain: 0.95 });
  filter.connect(env);
  env.connect(bus.dry);
  env.connect(sendWet).connect(bus.wet);
  env.connect(sendSpace).connect(bus.space);

  const stopAt = at + dur + 0.5;
  const vib = new OscillatorNode(ctx, { type: "sine", frequency: 5.4 });
  const vibAmt = new GainNode(ctx, { gain: 10 });
  vib.connect(vibAmt);
  vib.start(at + 0.12);
  vib.stop(stopAt);

  for (const [type, mult, detune, lv] of [
    ["sawtooth", 1, -7, 0.55],
    ["sawtooth", 1, 7, 0.55],
    ["triangle", 2, 3, 0.24],
  ] as const) {
    const o = new OscillatorNode(ctx, { type, frequency: (prevFreq ?? freq) * mult, detune });
    if (prevFreq) {
      o.frequency.setValueAtTime(prevFreq * mult, at);
      o.frequency.exponentialRampToValueAtTime(freq * mult, at + 0.065);
    }
    const og = new GainNode(ctx, { gain: lv });
    vibAmt.connect(o.detune);
    o.connect(og).connect(filter);
    o.start(at);
    o.stop(stopAt);
  }
}
