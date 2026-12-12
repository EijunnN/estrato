import { type GearSound, gearSound, type Pos, type UiSound, uiSound, type WoodSound, woodSound } from "./sfx";

/** What looping voices and music hang off: context, master bus, music sub-bus and white noise. */
export interface AudioBus {
  ctx: AudioContext;
  master: GainNode;
  music: GainNode;
  noise: AudioBuffer;
}

interface BurstOpts {
  type: BiquadFilterType;
  freq: number;
  q?: number;
  dur: number;
  gain: number;
  attack?: number;
  sweepTo?: number;
  pos?: Pos;
}

/**
 * Procedural sound effects (no assets): filtered noise + oscillators, shaped by
 * envelopes. Spatialized with PannerNodes for remote players' actions.
 */
export class Audio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicGain!: GainNode;
  private noise!: AudioBuffer;
  private masterVol = 0.8;
  private musicVol = 0.65;

  /** Must be called from a user gesture. */
  init() {
    if (this.ctx) return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.55 * this.masterVol;
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = this.musicVol;
    this.musicGain.connect(this.master);
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  /** The running context and master bus, or null until the first gesture has started it (or while suspended). */
  bus(): AudioBus | null {
    const ctx = this.ctx;
    return ctx && ctx.state === "running"
      ? { ctx, master: this.master, music: this.musicGain, noise: this.noise }
      : null;
  }

  setListener(x: number, y: number, z: number, fx: number, fy: number, fz: number) {
    const l = this.ctx?.listener;
    if (!l?.positionX) return;
    const t = this.ctx!.currentTime;
    const set = (p: AudioParam, v: number) => p.setTargetAtTime(v, t, 0.02);
    set(l.positionX, x);
    set(l.positionY, y);
    set(l.positionZ, z);
    set(l.forwardX, fx);
    set(l.forwardY, fy);
    set(l.forwardZ, fz);
  }

  private out(pos?: Pos): AudioNode {
    if (!pos) return this.master;
    const p = new PannerNode(this.ctx!, {
      panningModel: "HRTF",
      distanceModel: "inverse",
      refDistance: 2,
      maxDistance: 60,
      rolloffFactor: 1.2,
      positionX: pos.x,
      positionY: pos.y,
      positionZ: pos.z,
    });
    p.connect(this.master);
    return p;
  }

  /** @internal for sfx.ts */
  burst(opts: BurstOpts, delay = 0) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = opts.type;
    f.frequency.setValueAtTime(opts.freq, t);
    if (opts.sweepTo) f.frequency.exponentialRampToValueAtTime(opts.sweepTo, t + opts.dur);
    f.Q.value = opts.q ?? 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(opts.gain, t + (opts.attack ?? 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
    src.connect(f).connect(g).connect(this.out(opts.pos));
    src.start(t, Math.random() * 0.5, opts.dur + 0.05);
  }

  /** @internal for sfx.ts */
  tone(freq: number, dur: number, gain: number, type: OscillatorType = "sine", pos?: Pos, delay = 0) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out(pos));
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  footstep(intensity: number) {
    this.burst({
      type: "lowpass",
      freq: 500 + intensity * 500,
      dur: 0.09 + intensity * 0.05,
      gain: 0.12 + intensity * 0.18,
      q: 0.7,
    });
    this.burst({ type: "bandpass", freq: 2400, dur: 0.05, gain: 0.03 + intensity * 0.03, q: 1.5 });
  }

  jump() {
    this.burst({ type: "lowpass", freq: 700, dur: 0.12, gain: 0.15 });
  }

  land(impact: number) {
    const k = Math.min(impact / 12, 1);
    this.burst({ type: "lowpass", freq: 300 + k * 300, dur: 0.18 + k * 0.1, gain: 0.25 + k * 0.4, q: 0.8 });
  }

  whoosh() {
    this.burst({ type: "bandpass", freq: 600, sweepTo: 2200, dur: 0.22, gain: 0.08, attack: 0.08, q: 1.2 });
  }

  /** Pick hitting ore: metallic ring + rock crunch. */
  oreHit(pos?: Pos) {
    this.burst({ type: "lowpass", freq: 1400, dur: 0.16, gain: 0.55, q: 0.9, pos });
    this.burst({ type: "highpass", freq: 3500, dur: 0.07, gain: 0.25, pos });
    const base = 1300 + Math.random() * 250;
    this.tone(base, 0.35, 0.08, "triangle", pos);
    this.tone(base * 2.76, 0.18, 0.04, "sine", pos);
  }

  dullHit(pos?: Pos) {
    this.burst({ type: "lowpass", freq: 600, dur: 0.15, gain: 0.35, pos });
  }

  setVolume(v: number, music?: number) {
    this.masterVol = v;
    if (music !== undefined) this.musicVol = music;
    if (this.master) this.master.gain.value = 0.55 * v;
    if (this.musicGain && music !== undefined) {
      this.musicGain.gain.cancelScheduledValues(0);
      this.musicGain.gain.value = music;
    }
  }

  /** Dry wood rustle + snap. */
  branches() {
    this.burst({ type: "bandpass", freq: 1800, dur: 0.18, gain: 0.18, q: 0.8 });
    this.burst({ type: "highpass", freq: 3000, dur: 0.05, gain: 0.12 });
    this.burst({ type: "lowpass", freq: 600, dur: 0.12, gain: 0.15 });
  }
  splash(intensity: number) {
    this.burst({ type: "bandpass", freq: 900 + intensity * 600, dur: 0.18, gain: 0.12 + intensity * 0.15, q: 0.6 });
  }
  pickup() {
    this.tone(880, 0.12, 0.05, "sine");
    this.tone(1320, 0.18, 0.04, "sine", undefined, 0.06);
  }
  wood(kind: WoodSound, pos?: Pos) {
    woodSound(this, kind, pos);
  }
  gear(kind: GearSound, pos?: Pos) {
    gearSound(this, kind, pos);
  }
  ui(kind: UiSound) {
    uiSound(this, kind);
  }
}
