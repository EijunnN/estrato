import { createMix, release } from "./feel/mix";
import { type GearSound, gearSound, type Pos, type UiSound, uiSound, type WoodSound, woodSound } from "./sfx";

export type AudioBus = ReturnType<typeof createMix>;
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
  private mix?: AudioBus;
  private levels = [0.8, 0.65, 1, 1];
  private get master() {
    return this.mix!.master;
  }
  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    this.ctx = new AudioContext();
    this.mix = createMix(this.ctx);
    this.apply();
  }
  dispose() {
    this.mix?.dispose();
    this.mix = undefined;
    this.ctx = null;
  }
  bus() {
    return this.mix?.ctx.state === "running" ? this.mix : null;
  }
  private apply() {
    if (!this.mix) return;
    const { ctx, volume, music, master, ambient } = this.mix;
    [volume, music, master, ambient].forEach((n, i) => {
      n.gain.cancelScheduledValues(ctx.currentTime);
      n.gain.setTargetAtTime(this.levels[i]! * (i === 0 ? 0.55 : 1), ctx.currentTime, 0.018);
    });
  }
  setVolume(v: number, music = this.levels[1]!, effects = this.levels[2]!, ambient = this.levels[3]!) {
    this.levels = [v, music, effects, ambient];
    this.apply();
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
      panningModel: "equalpower",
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
    if (ctx?.state !== "running" || !this.mix!.budget.take(ctx.currentTime, delay + opts.dur + 0.08, 1, !!opts.pos))
      return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.mix!.noise;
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
    const dest = this.out(opts.pos);
    release(src, f, g, ...(dest === this.master ? [] : [dest]));
    src.connect(f).connect(g).connect(dest);
    src.loop = true;
    src.start(t, Math.random() * 0.5);
    src.stop(t + opts.dur + 0.02);
  }

  /** @internal for sfx.ts */
  tone(freq: number, dur: number, gain: number, type: OscillatorType = "sine", pos?: Pos, delay = 0, attack = 0.003) {
    const ctx = this.ctx;
    if (ctx?.state !== "running" || !this.mix!.budget.take(ctx.currentTime, delay + dur + 0.08, 1, !!pos)) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const dest = this.out(pos);
    release(o, g, ...(dest === this.master ? [] : [dest]));
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  whoosh() {
    this.burst({ type: "bandpass", freq: 600, sweepTo: 2200, dur: 0.22, gain: 0.08, attack: 0.08, q: 1.2 });
  }

  dullHit(pos?: Pos) {
    this.burst({ type: "lowpass", freq: 600, dur: 0.15, gain: 0.35, pos });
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
