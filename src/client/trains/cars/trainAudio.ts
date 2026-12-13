import type * as THREE from "three";
import type { Vec3 } from "../../../shared/rules/beltCurve";
import { TRAIN } from "../../../shared/trains/motion";
import type { Audio, AudioBus } from "../../audio/Audio";
import { release } from "../../audio/feel/mix";

/** Voices at once (the nearest moving trains), how far they carry (m) and the fade at the edge. */
const VOICES = 2;
const HEAR = 170;
const FADE = 40;
/** A rail joint every this many meters: both bogies of each car clack over it. */
const JOINT = 12;

/** A train as the audio hears it: where its locomotive is, how fast it runs and how far it has come on this trip. */
export interface HeardTrain {
  id: number;
  at: Vec3;
  speed: number;
  run: number;
}

const panner = (ctx: AudioContext) => {
  const p = ctx.createPanner();
  Object.assign(p, { panningModel: "HRTF", distanceModel: "inverse", refDistance: 9, maxDistance: HEAR });
  return p;
};

/** One train's sound: the traction motors' hum (two saws and a sub, pitched by speed) and the wheels' clack. */
class Traction {
  train: number | null = null;
  private joint = 0;
  private readonly out: GainNode;
  private readonly pan: PannerNode;
  private readonly oscs: OscillatorNode[];
  private readonly filter: BiquadFilterNode;

  constructor(private readonly bus: AudioBus) {
    const { ctx, master } = bus;
    this.out = new GainNode(ctx, { gain: 0 });
    this.pan = panner(ctx);
    this.out.connect(this.pan).connect(master);
    this.filter = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 500, Q: 3 });
    this.filter.connect(this.out);
    this.oscs = [0, 1, 2].map((i) => {
      const o = new OscillatorNode(ctx, { type: i < 2 ? "sawtooth" : "square", frequency: 60 });
      const level = new GainNode(ctx, { gain: i < 2 ? 0.12 : 0.05 });
      o.connect(level).connect(this.filter);
      release(o, level, this.filter, this.out, this.pan);
      o.start();
      return o;
    });
  }

  steer(h: HeardTrain, d: number) {
    const t = this.bus.ctx.currentTime;
    this.pan.positionX.setTargetAtTime(h.at.x, t, 0.05);
    this.pan.positionY.setTargetAtTime(h.at.y, t, 0.05);
    this.pan.positionZ.setTargetAtTime(h.at.z, t, 0.05);
    const k = h.speed / TRAIN.SPEED;
    // The motors whine up with speed (an inverter's rising pitch), duller and quieter near standstill.
    for (const [i, f] of [55, 55.7, 27.5].entries())
      this.oscs[i]?.frequency.setTargetAtTime(f * (1 + 5.5 * k), t, 0.12);
    this.filter.frequency.setTargetAtTime(300 + 1700 * k, t, 0.15);
    const edge = Math.min(1, (HEAR - d) / FADE);
    this.out.gain.setTargetAtTime(Math.max(0, (0.05 + 0.4 * Math.min(1, k * 2)) * edge), t, 0.12);
    const joint = Math.floor(h.run / JOINT);
    if (this.train === h.id && joint > this.joint && h.speed > 1.5) this.clack(Math.min(1, k * 1.6) * edge, h.speed);
    this.joint = joint;
  }

  release() {
    this.train = null;
    this.out.gain.setTargetAtTime(0, this.bus.ctx.currentTime, 0.3);
  }

  /** Each bogie's wheels over the joint: short knocks of filtered noise, front then back of each car. */
  private clack(level: number, speed: number) {
    const { ctx, noise } = this.bus;
    const now = ctx.currentTime;
    const gaps = [0, 4.5, 7.5, 12].map((m) => m / Math.max(2, speed));
    for (const [i, gap] of gaps.entries()) {
      if (!this.bus.budget.take(now, gap + 0.16, 1, true)) return;
      const src = new AudioBufferSourceNode(ctx, { buffer: noise, playbackRate: 0.8 + 0.1 * i });
      const band = new BiquadFilterNode(ctx, { type: "bandpass", frequency: 1800 - i * 150, Q: 2.5 });
      const g = new GainNode(ctx, { gain: 0 });
      g.gain.setValueAtTime(0, now + gap);
      g.gain.linearRampToValueAtTime(0.55 * level, now + gap + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + gap + 0.09);
      src.connect(band).connect(g).connect(this.pan);
      release(src, band, g);
      src.start(now + gap, Math.random(), 0.12);
    }
  }
}

/**
 * The trains' sound: a small pool of HRTF voices for the moving trains nearest the camera (hum rising with speed,
 * clack over every rail joint) and a short two-tone horn whenever one pulls out. Silent until the audio has started.
 */
export class TrainAudio {
  private voices: Traction[] = [];

  constructor(private readonly audio: Audio) {}

  update(moving: Iterable<HeardTrain>, eye: THREE.Vector3) {
    const near: Array<[HeardTrain, number]> = [];
    for (const h of moving) {
      const d = Math.hypot(h.at.x - eye.x, h.at.y - eye.y, h.at.z - eye.z);
      if (d < HEAR) near.push([{ ...h, at: { ...h.at } }, d]);
    }
    if (near.length === 0 && this.voices.every((v) => v.train === null)) return;
    const bus = this.audio.bus();
    if (!bus) return;
    if (this.voices.length === 0) this.voices = Array.from({ length: VOICES }, () => new Traction(bus));
    near.sort((a, b) => a[1] - b[1]);
    near.length = Math.min(near.length, VOICES);
    for (const v of this.voices) if (v.train !== null && !near.some(([h]) => h.id === v.train)) v.release();
    for (const [h, d] of near) {
      const v = this.voices.find((x) => x.train === h.id) ?? this.voices.find((x) => x.train === null);
      if (!v) continue;
      v.steer(h, d);
      v.train = h.id;
    }
  }

  /** The departure horn at `at`: two tones a minor third apart, a short blast. */
  horn(at: Vec3, eye: THREE.Vector3) {
    if (Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z) > HEAR * 1.5) return;
    const bus = this.audio.bus();
    if (!bus) return;
    const { ctx, master } = bus;
    const now = ctx.currentTime;
    if (!bus.budget.take(ctx.currentTime, 1.12, 2, true)) return;
    const pan = panner(ctx);
    pan.refDistance = 18;
    pan.positionX.value = at.x;
    pan.positionY.value = at.y + 3;
    pan.positionZ.value = at.z;
    const g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.05);
    g.gain.setValueAtTime(0.32, now + 0.75);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
    const tone = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 1600, Q: 1 });
    tone.connect(g).connect(pan).connect(master);
    for (const f of [311, 370]) {
      const o = new OscillatorNode(ctx, { type: "sawtooth", frequency: f });
      const gain = new GainNode(ctx, { gain: 0.22 });
      o.connect(gain).connect(tone);
      release(o, gain, tone, g, pan);
      o.start(now);
      o.stop(now + 1.1);
    }
  }
}
