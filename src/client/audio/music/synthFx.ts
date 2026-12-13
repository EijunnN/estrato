import type { AudioBus } from "../Audio";

/**
 * Analog Chillsynth / Dreamwave stereo bus: gentle tape saturation + warm lowpass +
 * studio-style procedural stereo space reverb + synced stereo ping-pong delay + pad sidechain bus.
 */
export interface SynthBus {
  ctx: AudioContext;
  noise: AudioBuffer;
  dry: GainNode;
  wet: GainNode;
  space: GainNode;
  padDuck: GainNode;
  out: GainNode;
  delayL: DelayNode;
  delayR: DelayNode;
  dispose(): void;
}

/** Gentle analog tape soft-clipper curve: warm 2nd/3rd harmonics without harsh clipping. */
function tapeCurve(): Float32Array<ArrayBuffer> {
  const n = 256;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    curve[i] = Math.tanh(x * 1.55) / Math.tanh(1.55);
  }
  return curve;
}

/** Procedural 2.4 s stereo Dreamwave space reverb impulse response (soft bloom, warm dark tail). */
function spaceImpulse(ctx: AudioContext, seconds = 2.4): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const u = i / len;
      const bloom = Math.min(1, i / (ctx.sampleRate * 0.035)); // gentle pre-delay swell
      const decay = (1 - u) ** 2.6 * bloom;
      const raw = (Math.random() * 2 - 1) * decay;
      // Progressive lowpass damping so highs decay faster than warm mids (classic Lexicon / 80s hall).
      const alpha = 0.28 * (1 - u * 0.65);
      lp += (raw - lp) * alpha;
      d[i] = lp * 1.35;
    }
  }
  return buf;
}

/** Build the stereo Chillsynth bus on top of `bus.music` so the Music slider controls all music voices together. */
export function createSynthBus(bus: AudioBus, level = 0.78): SynthBus {
  const { ctx, noise } = bus;
  const out = new GainNode(ctx, { gain: level });
  const sat = new WaveShaperNode(ctx, { curve: tapeCurve(), oversample: "2x" });
  const warm = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 9200, Q: 0.5 });
  const glue = new DynamicsCompressorNode(ctx, { threshold: -15, knee: 10, ratio: 1.65, attack: 0.032, release: 0.29 });
  out.connect(glue).connect(sat).connect(warm).connect(bus.music);

  const dry = new GainNode(ctx, { gain: 0.9 });
  dry.connect(out);

  // Lush Dreamwave stereo hall reverb (convolver with procedural stereo impulse).
  const space = new GainNode(ctx, { gain: 0.52 });
  const reverb = new ConvolverNode(ctx, { buffer: spaceImpulse(ctx) });
  const revFilter = new BiquadFilterNode(ctx, { type: "highpass", frequency: 140, Q: 0.6 });
  space.connect(revFilter).connect(reverb).connect(out);

  // Stereo ping-pong tape delay: warm filtered echoes bouncing L <-> R.
  const wet = new GainNode(ctx, { gain: 0.42 });
  const delayL = new DelayNode(ctx, { maxDelayTime: 1.2, delayTime: 0.46 });
  const delayR = new DelayNode(ctx, { maxDelayTime: 1.2, delayTime: 0.62 });
  const fbL = new GainNode(ctx, { gain: 0.36 });
  const fbR = new GainNode(ctx, { gain: 0.34 });
  const dampL = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 2300, Q: 0.7 });
  const dampR = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 2100, Q: 0.7 });
  const panL = new StereoPannerNode(ctx, { pan: -0.7 });
  const panR = new StereoPannerNode(ctx, { pan: 0.7 });

  wet.connect(delayL);
  delayL.connect(dampL).connect(panL).connect(out);
  dampL.connect(fbL).connect(delayR);
  delayR.connect(dampR).connect(panR).connect(out);
  dampR.connect(fbR).connect(delayL);

  // Pad sidechain node: ducks smoothly on each kick hit (drums.duckPads) for authentic Chillsynth breath.
  const padDuck = new GainNode(ctx, { gain: 1 });
  const padSpace = new GainNode(ctx, { gain: 0.68 });
  const padWet = new GainNode(ctx, { gain: 0.32 });
  const chorus: AudioNode[] = [];
  const lfo = new OscillatorNode(ctx, { frequency: 0.29 }),
    flutter = new OscillatorNode(ctx, { frequency: 5.8 });
  for (const side of [-1, 1]) {
    const delay = new DelayNode(ctx, { delayTime: 0.018 + side * 0.002 });
    const pan = new StereoPannerNode(ctx, { pan: side });
    const wetLevel = new GainNode(ctx, { gain: 0.34 });
    const mod = new GainNode(ctx, { gain: side * 0.0026 });
    const drift = new GainNode(ctx, { gain: 0.000042 });
    const damp = new BiquadFilterNode(ctx, { frequency: 3400 });
    lfo.connect(mod).connect(delay.delayTime);
    flutter.connect(drift).connect(delay.delayTime);
    padDuck.connect(delay).connect(damp).connect(pan).connect(wetLevel).connect(dry);
    chorus.push(delay, pan, wetLevel, mod, drift, damp);
  }
  lfo.start();
  flutter.start();
  padDuck.connect(dry);
  padDuck.connect(padSpace).connect(space);
  padDuck.connect(padWet).connect(wet);

  return {
    ctx,
    noise,
    dry,
    wet,
    space,
    padDuck,
    out,
    delayL,
    delayR,
    dispose() {
      lfo.stop();
      flutter.stop();
      for (const n of [...chorus, lfo, flutter, glue, delayL, delayR, dampL, dampR, panL, panR]) n.disconnect();
      padDuck.disconnect();
      padSpace.disconnect();
      padWet.disconnect();
      dry.disconnect();
      wet.disconnect();
      space.disconnect();
      revFilter.disconnect();
      reverb.disconnect();
      fbL.disconnect();
      fbR.disconnect();
      sat.disconnect();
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
