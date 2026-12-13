import type { WorldGen } from "../../../shared/world/worldgen";
import type { Audio, AudioBus } from "../Audio";
import { release } from "../feel/mix";
import { SynthMusic } from "../music/SynthMusic";
import { type AmbienceMix, ambienceMix, waterNear } from "./ambienceMix";

/** How often the spot is sampled (s), and how slowly the sound follows it (s, time constant). */
const RESAMPLE = 0.5;
const GLIDE = 1.5;
/** Overall level under the master volume. */
const LEVEL = 0.6;

interface Layers {
  out: GainNode;
  wind: GainNode;
  windBand: BiquadFilterNode;
  gust: GainNode;
  surf: GainNode;
  rumble: GainNode;
  rumbleOsc: OscillatorNode;
  pad: GainNode;
  sources: AudioScheduledSourceNode[];
}

/**
 * The planet's ambience (no assets): a filtered breeze that swells in slow gusts and changes with the biome
 * underfoot, the shore washing in and out near water, a low rumble over the toxic moor and a calm pad at night
 * (ambienceMix). Built on the master bus once the audio has started, so the volume setting applies and it falls
 * silent with the rest of the sound while the context is suspended.
 */
export class Ambience {
  private layers: Layers | null = null;
  private readonly music: SynthMusic;
  private sampleIn = 0;
  private lastToxic = 0;

  constructor(
    private readonly audio: Audio,
    private readonly world: WorldGen,
    private readonly night: () => number,
  ) {
    this.music = new SynthMusic(audio);
  }

  update(dt: number, pos: { x: number; y: number; z: number }) {
    const bus = this.audio.bus();
    if (!bus) return;
    this.layers ??= build(bus);
    this.music.update(this.night(), this.lastToxic);
    this.sampleIn -= dt;
    if (this.sampleIn > 0) return;
    this.sampleIn = RESAMPLE;
    const weights = this.world.biomeWeights(pos.x, pos.z);
    this.lastToxic = weights[3];
    const water = waterNear((x, z) => this.world.height(x, z), pos);
    const mix = ambienceMix(weights, water, this.night(), pos.y);
    steer(this.layers, mix, bus.ctx.currentTime);
  }

  dispose() {
    this.music.dispose();
    for (const s of this.layers?.sources ?? []) s.stop();
    this.layers?.out.disconnect();
    this.layers = null;
  }
}

function steer(l: Layers, m: AmbienceMix, now: number) {
  const set = (p: AudioParam, v: number) => p.setTargetAtTime(v, now, GLIDE);
  set(l.wind.gain, m.wind * (1 - m.gust / 2));
  set(l.gust.gain, (m.wind * m.gust) / 2);
  set(l.windBand.frequency, m.windFreq);
  set(l.windBand.Q, m.windQ);
  set(l.surf.gain, m.surf);
  set(l.rumble.gain, m.rumble);
  set(l.rumbleOsc.frequency, m.rumbleFreq);
  set(l.pad.gain, m.pad);
}

function build({ ctx, ambient: master, noise }: AudioBus): Layers {
  const out = new GainNode(ctx, { gain: LEVEL });
  out.connect(master);
  const loop = (rate: number) => new AudioBufferSourceNode(ctx, { buffer: noise, loop: true, playbackRate: rate });
  const lfo = (hz: number, depth: number, into: AudioParam) => {
    const o = new OscillatorNode(ctx, { frequency: hz });
    o.connect(new GainNode(ctx, { gain: depth })).connect(into);
    return o;
  };
  // Breeze: band-passed noise; a slow LFO, scaled by `gust`, swells it.
  const windNoise = loop(0.5);
  const windBand = new BiquadFilterNode(ctx, { type: "bandpass", frequency: 600, Q: 0.7 });
  const wind = new GainNode(ctx, { gain: 0 });
  const gust = new GainNode(ctx, { gain: 0 });
  const gustLfo = new OscillatorNode(ctx, { frequency: 0.07 });
  gustLfo.connect(gust);
  windNoise.connect(windBand).connect(wind).connect(out);
  gust.connect(wind.gain);
  // Shore: low-passed noise breathing in and out like waves.
  const surfNoise = loop(0.35);
  const surfSwell = new GainNode(ctx, { gain: 0.7 });
  const surf = new GainNode(ctx, { gain: 0 });
  const swell = lfo(0.11, 0.3, surfSwell.gain);
  surfNoise.connect(new BiquadFilterNode(ctx, { type: "lowpass", frequency: 650, Q: 0.4 })).connect(surfSwell);
  surfSwell.connect(surf).connect(out);
  // Rumble: a deep sine and very low noise.
  const rumble = new GainNode(ctx, { gain: 0 });
  const rumbleOsc = new OscillatorNode(ctx, { frequency: 40 });
  const rumbleNoise = loop(0.25);
  rumbleOsc.connect(rumble);
  rumbleNoise.connect(new BiquadFilterNode(ctx, { type: "lowpass", frequency: 110 })).connect(rumble);
  rumble.connect(out);
  // Night sub-drone: a soft F# octave (F#2 and F#3) consonant with both day and night Chillsynth progressions.
  const pad = new GainNode(ctx, { gain: 0 });
  const padTone = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 320 });
  const tones = [92.5, 185.0].map((f) => new OscillatorNode(ctx, { type: "triangle", frequency: f }));
  for (const t of tones) t.connect(padTone);
  padTone.connect(pad).connect(out);
  const sources = [windNoise, gustLfo, surfNoise, swell, rumbleOsc, rumbleNoise, ...tones];
  for (const s of sources) {
    release(s);
    s.start();
  }
  release(windNoise, windBand, wind, gust, surfSwell, surf, rumble, pad, padTone, out);
  return { out, wind, windBand, gust, surf, rumble, rumbleOsc, pad, sources };
}
