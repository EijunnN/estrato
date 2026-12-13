import type { AudioBus } from "./Audio";
import { release } from "./feel/mix";
import type { Timbre } from "./machines/timbres";

export { type Timbre, timbreOf } from "./machines/timbres";

/** Smoothing for every change (s): long enough that nothing ever clicks. */
const EASE = 0.25;

/**
 * One looping spatial voice (drone + hum + noise → pulse → level → HRTF panner →
 * master), built once and handed from machine to machine: it only snaps to a new
 * timbre and place while silent, and every other change glides.
 */
export class Voice {
  /** The machine it plays, or null while free. */
  machine: number | null = null;
  /** Fading out until this time (context seconds): not free to take yet. */
  busyUntil = 0;
  private readonly panner: PannerNode;
  private readonly level: GainNode;
  private readonly pulse: GainNode;
  private readonly lfo: OscillatorNode;
  private readonly lfoDepth: GainNode;
  private readonly osc: OscillatorNode;
  private readonly lowpass: BiquadFilterNode;
  private readonly droneGain: GainNode;
  private readonly hum: OscillatorNode;
  private readonly humGain: GainNode;
  private readonly noise: AudioBufferSourceNode;
  private readonly band: BiquadFilterNode;
  private readonly noiseGain: GainNode;

  constructor(private readonly bus: AudioBus) {
    const ctx = bus.ctx;
    this.panner = new PannerNode(ctx, {
      ...{ panningModel: "HRTF", distanceModel: "inverse" },
      ...{ refDistance: 4, maxDistance: 38, rolloffFactor: 1.4 },
    });
    this.level = new GainNode(ctx, { gain: 0 });
    this.pulse = new GainNode(ctx, { gain: 1 });
    this.lfo = new OscillatorNode(ctx, { frequency: 1 });
    this.lfoDepth = new GainNode(ctx, { gain: 0 });
    this.osc = new OscillatorNode(ctx, { type: "sawtooth", frequency: 60 });
    this.lowpass = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 200, Q: 0.7 });
    this.droneGain = new GainNode(ctx, { gain: 0 });
    this.hum = new OscillatorNode(ctx, { frequency: 120 });
    this.humGain = new GainNode(ctx, { gain: 0 });
    this.noise = new AudioBufferSourceNode(ctx, { buffer: bus.noise, loop: true });
    this.band = new BiquadFilterNode(ctx, { type: "bandpass", frequency: 400 });
    this.noiseGain = new GainNode(ctx, { gain: 0 });
    this.osc.connect(this.lowpass).connect(this.droneGain).connect(this.pulse);
    this.hum.connect(this.humGain).connect(this.pulse);
    this.noise.connect(this.band).connect(this.noiseGain).connect(this.pulse);
    this.lfo.connect(this.lfoDepth).connect(this.pulse.gain);
    this.pulse.connect(this.level).connect(this.panner).connect(bus.ambient);
    release(this.lfo, this.lfoDepth, this.pulse, this.level, this.panner);
    release(this.osc, this.lowpass, this.droneGain);
    release(this.hum, this.humGain);
    release(this.noise, this.noiseGain, this.band);
    for (const s of [this.lfo, this.osc, this.hum, this.noise]) s.start();
  }

  /** Take a machine: jump (silently) to its timbre and place, then rise to `level`. */
  take(id: number, t: Timbre, x: number, y: number, z: number, level: number) {
    const now = this.bus.ctx.currentTime;
    this.machine = id;
    this.osc.type = t.wave;
    this.band.type = t.noise;
    for (const [p, v] of this.params(t, x, y, z)) p.setValueAtTime(v, now);
    this.level.gain.setTargetAtTime(level, now, EASE * 2);
  }

  /** Glide toward a timbre (same machine, new load) and level (distance). */
  steer(t: Timbre, level: number) {
    const now = this.bus.ctx.currentTime;
    for (const [p, v] of this.params(t)) p.setTargetAtTime(v, now, EASE);
    this.level.gain.setTargetAtTime(level, now, EASE);
  }

  /** Let go: fade out, free once silent. */
  release() {
    const now = this.bus.ctx.currentTime;
    this.machine = null;
    this.busyUntil = now + EASE * 6;
    this.level.gain.setTargetAtTime(0, now, EASE);
  }

  /** The press landing: a low thud, a metallic clank and a pneumatic sigh (into this voice's level and place). */
  thump() {
    this.hit("lowpass", 230, 0.6, 0, 0.32, 1);
    this.hit("bandpass", 1700, 0.09, 0, 0.1, 4);
    this.hit("highpass", 2800, 0.035, 0.14, 0.35, 0.8);
  }

  /** A weld: a few crackling bursts of bright noise and a low clank as the part is set. */
  weld() {
    this.hit("lowpass", 180, 0.4, 0, 0.28, 1);
    for (let i = 0; i < 4; i++) this.hit("highpass", 3600 + Math.random() * 2400, 0.05, 0.08 + i * 0.07, 0.06, 0.7);
  }

  private hit(type: BiquadFilterType, freq: number, gain: number, delay: number, dur: number, q: number) {
    const ctx = this.bus.ctx;
    if (!this.bus.budget.take(ctx.currentTime, delay + dur + 0.06, 1, true)) return;
    const t = ctx.currentTime + delay;
    const src = new AudioBufferSourceNode(ctx, { buffer: this.bus.noise, playbackRate: 0.9 + Math.random() * 0.2 });
    const g = new GainNode(ctx, { gain: 0.0001 });
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const f = new BiquadFilterNode(ctx, { type, frequency: freq, Q: q });
    src.connect(f).connect(g).connect(this.level);
    release(src, f, g);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  }

  private params(t: Timbre, x?: number, y?: number, z?: number): [AudioParam, number][] {
    const out: [AudioParam, number][] = [
      [this.osc.frequency, t.base],
      [this.lowpass.frequency, t.cutoff],
      [this.droneGain.gain, t.drone],
      [this.hum.frequency, t.hum],
      [this.humGain.gain, t.humGain],
      [this.band.frequency, t.noiseFreq],
      [this.band.Q, t.noiseQ],
      [this.noiseGain.gain, t.noiseGain],
      [this.lfo.frequency, t.pulse],
      [this.lfoDepth.gain, t.depth / 2],
      [this.pulse.gain, 1 - t.depth / 2],
    ];
    if (x !== undefined && y !== undefined && z !== undefined)
      out.push([this.panner.positionX, x], [this.panner.positionY, y], [this.panner.positionZ, z]);
    return out;
  }

  dispose() {
    for (const s of [this.lfo, this.osc, this.hum, this.noise]) s.stop();
    this.panner.disconnect();
  }
}
