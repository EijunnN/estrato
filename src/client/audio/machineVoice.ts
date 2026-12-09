import type { MachineType } from "../../shared/data/machines";
import type { AudioBus } from "./Audio";

/** One machine's sound: a filtered drone, a hum, a band of noise, all pulsed by a slow LFO. */
export interface Timbre {
  wave: OscillatorType;
  /** Drone pitch (Hz) and the lowpass it goes through. */
  base: number;
  cutoff: number;
  drone: number;
  /** A pure hum (Hz) under or over the drone. */
  hum: number;
  humGain: number;
  noise: BiquadFilterType;
  noiseFreq: number;
  noiseQ: number;
  noiseGain: number;
  /** Rhythm (Hz) and how deep it cuts (0..1). */
  pulse: number;
  depth: number;
}

/** How each building sounds while it works; low, filtered and quiet so a factory never tires the ear. */
export function timbreOf(type: MachineType, load: number): Timbre | null {
  if (type === "generator") {
    // Combustion engine: a growling 50–75 Hz drone that chugs, and exhaust breath, both rising with load.
    const base = 50 + 25 * load;
    return { ...ENGINE, base, cutoff: 170 + 220 * load, hum: base * 2, noiseGain: 0.05 + 0.06 * load, pulse: base / 4 };
  }
  if (type === "extractor") return DRILL;
  if (type === "smelter") return FURNACE;
  if (type === "assembler") return SERVO;
  if (type === "pump") return PUMP;
  if (type === "turbine") {
    // Steam turbine: a whine that climbs with load over the boiler's hiss.
    const base = 96 + 60 * load;
    return { ...STEAM, base, cutoff: 420 + 500 * load, hum: base * 3, noiseGain: 0.05 + 0.07 * load };
  }
  return null;
}

/** Electric motor and the water rushing through the impeller. */
const PUMP: Timbre = {
  ...{ wave: "triangle", base: 74, cutoff: 320, drone: 0.08, hum: 148, humGain: 0.02 },
  ...{ noise: "lowpass", noiseFreq: 520, noiseQ: 0.8, noiseGain: 0.11, pulse: 1.6, depth: 0.25 },
};
const STEAM: Timbre = {
  ...{ wave: "sawtooth", base: 96, cutoff: 420, drone: 0.06, hum: 288, humGain: 0.014 },
  ...{ noise: "highpass", noiseFreq: 2600, noiseQ: 0.7, noiseGain: 0.05, pulse: 0.22, depth: 0.1 },
};

const ENGINE: Timbre = {
  ...{ wave: "sawtooth", base: 50, cutoff: 170, drone: 0.16, hum: 100, humGain: 0.035 },
  ...{ noise: "bandpass", noiseFreq: 420, noiseQ: 0.7, noiseGain: 0.05, pulse: 12.5, depth: 0.3 },
};
/** Geared motor and the auger's knock, on the beat of its head bobbing. */
const DRILL: Timbre = {
  ...{ wave: "triangle", base: 62, cutoff: 260, drone: 0.13, hum: 124, humGain: 0.025 },
  ...{ noise: "bandpass", noiseFreq: 1300, noiseQ: 1.2, noiseGain: 0.045, pulse: 2.86, depth: 0.55 },
};
/** Burner roar (low band of noise, slowly breathing) over a faint 100 Hz electric hum. */
const FURNACE: Timbre = {
  ...{ wave: "sine", base: 100, cutoff: 400, drone: 0.045, hum: 200, humGain: 0.012 },
  ...{ noise: "bandpass", noiseFreq: 260, noiseQ: 0.6, noiseGain: 0.22, pulse: 0.35, depth: 0.2 },
};
/** Servo drone with a thin whine and air hiss; the press adds its own thump each stroke. */
const SERVO: Timbre = {
  ...{ wave: "sawtooth", base: 82, cutoff: 300, drone: 0.07, hum: 330, humGain: 0.01 },
  ...{ noise: "bandpass", noiseFreq: 2200, noiseQ: 2, noiseGain: 0.014, pulse: 0.9, depth: 0.15 },
};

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
    this.pulse.connect(this.level).connect(this.panner).connect(bus.master);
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

  private hit(type: BiquadFilterType, freq: number, gain: number, delay: number, dur: number, q: number) {
    const ctx = this.bus.ctx;
    const t = ctx.currentTime + delay;
    const src = new AudioBufferSourceNode(ctx, { buffer: this.bus.noise, playbackRate: 0.9 + Math.random() * 0.2 });
    const g = new GainNode(ctx, { gain: 0.0001 });
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src
      .connect(new BiquadFilterNode(ctx, { type, frequency: freq, Q: q }))
      .connect(g)
      .connect(this.level);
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
