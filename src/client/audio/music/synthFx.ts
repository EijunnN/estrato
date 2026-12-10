import type { AudioBus } from "../Audio";

/**
 * Analog Chillsynth / Dreamwave stereo bus: gentle tape saturation + warm lowpass +
 * dotted-eighth/quarter stereo ping-pong delay + sidechain ducking bus for pads.
 */
export interface SynthBus {
  ctx: AudioContext;
  noise: AudioBuffer;
  dry: GainNode;
  wet: GainNode;
  padDuck: GainNode;
  out: GainNode;
  delayL: DelayNode;
  delayR: DelayNode;
  dispose(): void;
}

/** Gentle analog tape soft-clipper curve: adds warm 2nd/3rd harmonics without harsh distortion. */
function tapeCurve(): Float32Array<ArrayBuffer> {
  const n = 256;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    curve[i] = Math.tanh(x * 1.45) / Math.tanh(1.45);
  }
  return curve;
}

/** Build the stereo Chillsynth bus on top of `bus.music` so the Music slider controls all music voices together. */
export function createSynthBus(bus: AudioBus, level = 0.28): SynthBus {
  const { ctx, noise } = bus;
  const out = new GainNode(ctx, { gain: level });
  const sat = new WaveShaperNode(ctx, { curve: tapeCurve(), oversample: "2x" });
  const warm = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 8200, Q: 0.5 });
  out.connect(sat).connect(warm).connect(bus.music);

  const dry = new GainNode(ctx, { gain: 0.92 });
  dry.connect(out);

  // Stereo ping-pong tape delay: warm filtered echoes bouncing L <-> R.
  const wet = new GainNode(ctx, { gain: 0.45 });
  const delayL = new DelayNode(ctx, { maxDelayTime: 1.2, delayTime: 0.46 });
  const delayR = new DelayNode(ctx, { maxDelayTime: 1.2, delayTime: 0.62 });
  const fbL = new GainNode(ctx, { gain: 0.36 });
  const fbR = new GainNode(ctx, { gain: 0.34 });
  const dampL = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 2100, Q: 0.7 });
  const dampR = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 1950, Q: 0.7 });
  const panL = new StereoPannerNode(ctx, { pan: -0.68 });
  const panR = new StereoPannerNode(ctx, { pan: 0.68 });

  wet.connect(delayL);
  delayL.connect(dampL).connect(panL).connect(out);
  dampL.connect(fbL).connect(delayR);
  delayR.connect(dampR).connect(panR).connect(out);
  dampR.connect(fbR).connect(delayL);

  // Pad sidechain node: ducks gently on each kick hit (drums.duckPads) for authentic Chillsynth breath.
  const padDuck = new GainNode(ctx, { gain: 1 });
  const padWet = new GainNode(ctx, { gain: 0.52 });
  padDuck.connect(dry);
  padDuck.connect(padWet).connect(wet);

  return {
    ctx,
    noise,
    dry,
    wet,
    padDuck,
    out,
    delayL,
    delayR,
    dispose() {
      padDuck.disconnect();
      padWet.disconnect();
      dry.disconnect();
      wet.disconnect();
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
