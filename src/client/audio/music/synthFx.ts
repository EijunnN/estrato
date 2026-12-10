import type { AudioBus } from "../Audio";

/**
 * Analog-flavored stereo Synthwave bus (warm lowpass + dotted-eighth stereo ping-pong delay)
 * plus three classic poly-synth voice builders: detuned Juno pad, pulsing 80s bass and glassy arp pluck.
 */
export interface SynthBus {
  ctx: AudioContext;
  dry: GainNode;
  wet: GainNode;
  out: GainNode;
  delayL: DelayNode;
  delayR: DelayNode;
  dispose(): void;
}

/** Build the stereo bus on top of `bus.music` so the Music slider controls all synthwave voices together. */
export function createSynthBus(bus: AudioBus, level = 0.24): SynthBus {
  const { ctx } = bus;
  const out = new GainNode(ctx, { gain: level });
  const warm = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 8800, Q: 0.5 });
  out.connect(warm).connect(bus.music);

  const dry = new GainNode(ctx, { gain: 0.92 });
  dry.connect(out);

  // Stereo ping-pong tape delay: warm filtered echoes bouncing L <-> R.
  const wet = new GainNode(ctx, { gain: 0.42 });
  const delayL = new DelayNode(ctx, { maxDelayTime: 1.2, delayTime: 0.375 });
  const delayR = new DelayNode(ctx, { maxDelayTime: 1.2, delayTime: 0.5 });
  const fbL = new GainNode(ctx, { gain: 0.34 });
  const fbR = new GainNode(ctx, { gain: 0.32 });
  const dampL = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 2300, Q: 0.7 });
  const dampR = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 2100, Q: 0.7 });
  const panL = new StereoPannerNode(ctx, { pan: -0.65 });
  const panR = new StereoPannerNode(ctx, { pan: 0.65 });

  wet.connect(delayL);
  delayL.connect(dampL).connect(panL).connect(out);
  dampL.connect(fbL).connect(delayR);
  delayR.connect(dampR).connect(panR).connect(out);
  dampR.connect(fbR).connect(delayL);

  return {
    ctx,
    dry,
    wet,
    out,
    delayL,
    delayR,
    dispose() {
      dry.disconnect();
      wet.disconnect();
      fbL.disconnect();
      fbR.disconnect();
      warm.disconnect();
      out.disconnect();
    },
  };
}

/** Tune the stereo ping-pong delay to dotted-eighth & quarter-note subdivisions of `bpm`. */
export function syncDelayTempo(bus: SynthBus, bpm: number, now: number) {
  const beat = 60 / Math.max(40, bpm);
  bus.delayL.delayTime.setTargetAtTime(Math.min(1.1, beat * 0.75), now, 0.4);
  bus.delayR.delayTime.setTargetAtTime(Math.min(1.1, beat * 1.0), now, 0.4);
}

/**
 * Warm Juno-60 / Vangelis analog pad chord: two slightly detuned sawtooth oscillators per note
 * through a resonant lowpass with a slow swell and release, fed into both dry and stereo delay.
 */
export function playPadChord(
  bus: SynthBus,
  freqs: readonly number[],
  at: number,
  dur: number,
  cutoff: number,
  gain: number,
) {
  const { ctx } = bus;
  const filter = new BiquadFilterNode(ctx, { type: "lowpass", frequency: Math.max(180, cutoff * 0.42), Q: 1.5 });
  filter.frequency.exponentialRampToValueAtTime(Math.max(260, cutoff), at + dur * 0.45);
  filter.frequency.exponentialRampToValueAtTime(Math.max(160, cutoff * 0.36), at + dur + 1.8);

  const env = new GainNode(ctx, { gain: 0.0001 });
  const peak = Math.max(0.0005, gain / Math.max(1, freqs.length * 1.45));
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(peak, at + Math.min(1.6, dur * 0.35));
  env.gain.setValueAtTime(peak * 0.85, at + dur * 0.82);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur + 2.2);

  const sendWet = new GainNode(ctx, { gain: 0.48 });
  filter.connect(env);
  env.connect(bus.dry);
  env.connect(sendWet).connect(bus.wet);

  const stopAt = at + dur + 2.35;
  for (const f of freqs) {
    for (const detune of [-7.5, 7.5]) {
      const o = new OscillatorNode(ctx, { type: "sawtooth", frequency: f, detune });
      o.connect(filter);
      o.start(at);
      o.stop(stopAt);
    }
  }
}

/**
 * Classic 80s pulsing synthwave bass: detuned sawtooth + sub-octave triangle with a punchy filter envelope.
 */
export function playBassPulse(bus: SynthBus, freq: number, at: number, dur: number, cutoff: number, gain: number) {
  const { ctx } = bus;
  const filter = new BiquadFilterNode(ctx, { type: "lowpass", frequency: Math.max(180, cutoff), Q: 2.2 });
  filter.frequency.setValueAtTime(Math.max(220, cutoff * 1.35), at);
  filter.frequency.exponentialRampToValueAtTime(Math.max(110, cutoff * 0.32), at + Math.min(0.24, dur));

  const env = new GainNode(ctx, { gain: 0.0001 });
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(Math.max(0.0005, gain), at + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.06);

  filter.connect(env).connect(bus.dry);
  const stopAt = at + dur + 0.09;

  for (const [type, mult, detune] of [
    ["sawtooth", 1, -5],
    ["sawtooth", 1, 5],
    ["triangle", 0.5, 0],
  ] as const) {
    const o = new OscillatorNode(ctx, { type, frequency: freq * mult, detune });
    o.connect(filter);
    o.start(at);
    o.stop(stopAt);
  }
}

/**
 * Dreamy glassy analog arpeggio pluck: detuned saw + triangle with snappy resonant filter decay into stereo delay.
 */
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
  const filter = new BiquadFilterNode(ctx, { type: "lowpass", frequency: Math.max(400, cutoff), Q: 3.1 });
  filter.frequency.setValueAtTime(Math.max(500, cutoff * 1.6), at);
  filter.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.25), at + Math.min(0.32, dur));

  const env = new GainNode(ctx, { gain: 0.0001 });
  env.gain.setValueAtTime(0.0001, at);
  env.gain.linearRampToValueAtTime(Math.max(0.0005, gain), at + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.16);

  const panner = new StereoPannerNode(ctx, { pan });
  const sendWet = new GainNode(ctx, { gain: 0.72 });
  filter.connect(env).connect(panner);
  panner.connect(bus.dry);
  panner.connect(sendWet).connect(bus.wet);

  const stopAt = at + dur + 0.2;
  const a = new OscillatorNode(ctx, { type: "sawtooth", frequency: freq, detune: -4 });
  const b = new OscillatorNode(ctx, { type: "triangle", frequency: freq * 2, detune: 4 });
  const bGain = new GainNode(ctx, { gain: 0.32 });
  a.connect(filter);
  b.connect(bGain).connect(filter);
  a.start(at);
  b.start(at);
  a.stop(stopAt);
  b.stop(stopAt);
}
