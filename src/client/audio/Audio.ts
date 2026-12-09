import { type GearSound, gearSound, type Pos, type UiSound, uiSound, type WoodSound, woodSound } from "./sfx";

/** What looping voices (machine hums) hang off: the context, the master bus and a second of white noise. */
export interface AudioBus {
  ctx: AudioContext;
  master: GainNode;
  noise: AudioBuffer;
}

/**
 * Procedural sound effects (no assets): filtered noise + oscillators, shaped by
 * envelopes. Spatialized with PannerNodes for remote players' actions.
 */
export class Audio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;

  /** Must be called from a user gesture. */
  init() {
    if (this.ctx) return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  /** The running context and master bus, or null until the first gesture has started it (or while suspended). */
  bus(): AudioBus | null {
    const ctx = this.ctx;
    return ctx && ctx.state === "running" ? { ctx, master: this.master, noise: this.noise } : null;
  }

  setListener(x: number, y: number, z: number, fx: number, fy: number, fz: number) {
    const l = this.ctx?.listener;
    if (!l?.positionX) return;
    const t = this.ctx!.currentTime;
    l.positionX.setTargetAtTime(x, t, 0.02);
    l.positionY.setTargetAtTime(y, t, 0.02);
    l.positionZ.setTargetAtTime(z, t, 0.02);
    l.forwardX.setTargetAtTime(fx, t, 0.02);
    l.forwardY.setTargetAtTime(fy, t, 0.02);
    l.forwardZ.setTargetAtTime(fz, t, 0.02);
  }

  private out(pos?: { x: number; y: number; z: number }): AudioNode {
    if (!pos) return this.master;
    const p = this.ctx!.createPanner();
    p.panningModel = "HRTF";
    p.distanceModel = "inverse";
    p.refDistance = 2;
    p.maxDistance = 60;
    p.rolloffFactor = 1.2;
    p.positionX.value = pos.x;
    p.positionY.value = pos.y;
    p.positionZ.value = pos.z;
    p.connect(this.master);
    return p;
  }

  /** @internal for sfx.ts */
  burst(
    opts: {
      type: BiquadFilterType;
      freq: number;
      q?: number;
      dur: number;
      gain: number;
      attack?: number;
      sweepTo?: number;
      pos?: { x: number; y: number; z: number };
    },
    delay = 0,
  ) {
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
  tone(
    freq: number,
    dur: number,
    gain: number,
    type: OscillatorType = "sine",
    pos?: { x: number; y: number; z: number },
    delay = 0,
  ) {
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
  oreHit(pos?: { x: number; y: number; z: number }) {
    this.burst({ type: "lowpass", freq: 1400, dur: 0.16, gain: 0.55, q: 0.9, pos });
    this.burst({ type: "highpass", freq: 3500, dur: 0.07, gain: 0.25, pos });
    const base = 1300 + Math.random() * 250;
    this.tone(base, 0.35, 0.08, "triangle", pos);
    this.tone(base * 2.76, 0.18, 0.04, "sine", pos);
  }

  dullHit(pos?: { x: number; y: number; z: number }) {
    this.burst({ type: "lowpass", freq: 600, dur: 0.15, gain: 0.35, pos });
  }

  setVolume(v: number) {
    if (this.master) this.master.gain.value = 0.55 * v;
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

  /** Pick biting into a trunk, the trunk giving way, the tree hitting the ground. */
  wood(kind: WoodSound, pos?: Pos) {
    woodSound(this, kind, pos);
  }

  /** Placing a machine, taking one down, clipping a cable or belt on. */
  gear(kind: GearSound, pos?: Pos) {
    gearSound(this, kind, pos);
  }

  /** Wrist computer / hologram blips. */
  ui(kind: UiSound) {
    uiSound(this, kind);
  }
}
