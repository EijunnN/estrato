import type * as THREE from "three";
import type { Vec3 } from "../../shared/drones/flight";
import type { Audio, AudioBus } from "../audio/Audio";
import { release } from "../audio/feel/mix";

/** Voices at once (the nearest flying drones), how far they carry (m) and the fade at the edge. */
const VOICES = 3;
const HEAR = 140;
const FADE = 30;
const MIX = 0.5;
/** The rotors' pitches at rest (Hz): two detuned saws and their octave. */
const TONES = [118, 121.5, 236];

interface Heard {
  id: number;
  at: Vec3;
  /** 1 climbing or landing (rotors working hardest), less while cruising. */
  effort: number;
}

/** One drone's buzz: two detuned saws through a lowpass (the rotors), a band of rushing air, in 3D. */
class Buzz {
  drone: number | null = null;
  private readonly out: GainNode;
  private readonly pan: PannerNode;
  private readonly oscs: OscillatorNode[];
  private readonly filter: BiquadFilterNode;

  constructor(private readonly bus: AudioBus) {
    const { ctx, master, noise } = bus;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.pan = ctx.createPanner();
    Object.assign(this.pan, { panningModel: "HRTF", distanceModel: "inverse", refDistance: 7, maxDistance: HEAR });
    this.pan.rolloffFactor = 1;
    this.out.connect(this.pan).connect(master);
    this.filter = ctx.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = 900;
    this.filter.Q.value = 2;
    this.filter.connect(this.out);
    this.oscs = TONES.map((f, i) => {
      const o = ctx.createOscillator();
      o.type = i < 2 ? "sawtooth" : "triangle";
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = i < 2 ? 0.16 : 0.06;
      o.connect(g).connect(this.filter);
      release(o, g, this.filter);
      o.start();
      return o;
    });
    const air = ctx.createBufferSource();
    air.buffer = noise;
    air.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1500;
    band.Q.value = 0.8;
    const airGain = ctx.createGain();
    airGain.gain.value = 0.22;
    air.connect(band).connect(airGain).connect(this.out);
    release(air, band, airGain, this.out, this.pan);
    air.start();
  }

  steer(h: Heard, d: number) {
    const t = this.bus.ctx.currentTime;
    this.pan.positionX.setTargetAtTime(h.at.x, t, 0.05);
    this.pan.positionY.setTargetAtTime(h.at.y, t, 0.05);
    this.pan.positionZ.setTargetAtTime(h.at.z, t, 0.05);
    const pitch = 0.85 + 0.3 * h.effort;
    this.oscs.forEach((o, i) => {
      o.frequency.setTargetAtTime((TONES[i] ?? 118) * pitch, t, 0.3);
    });
    this.filter.frequency.setTargetAtTime(600 + 900 * h.effort, t, 0.3);
    const level = MIX * (0.55 + 0.45 * h.effort) * Math.min(1, (HEAR - d) / FADE);
    this.out.gain.setTargetAtTime(Math.max(0, level), t, 0.15);
  }

  release() {
    this.drone = null;
    this.out.gain.setTargetAtTime(0, this.bus.ctx.currentTime, 0.25);
  }
}

/**
 * The buzz of flying drones: a small pool of looping HRTF voices given to the drones nearest the camera, louder and
 * higher while they climb or land, fading out at the edge of earshot. Silent until the audio has started.
 */
export class DroneAudio {
  private voices: Buzz[] = [];

  constructor(private readonly audio: Audio) {}

  update(flying: Iterable<Heard>, eye: THREE.Vector3) {
    const near: Array<[Heard, number]> = [];
    for (const h of flying) {
      const d = Math.hypot(h.at.x - eye.x, h.at.y - eye.y, h.at.z - eye.z);
      if (d < HEAR) near.push([{ ...h, at: { ...h.at } }, d]);
    }
    if (near.length === 0 && this.voices.every((v) => v.drone === null)) return;
    const bus = this.audio.bus();
    if (!bus) return;
    if (this.voices.length === 0) this.voices = Array.from({ length: VOICES }, () => new Buzz(bus));
    near.sort((a, b) => a[1] - b[1]);
    near.length = Math.min(near.length, VOICES);
    for (const v of this.voices) if (v.drone !== null && !near.some(([h]) => h.id === v.drone)) v.release();
    for (const [h, d] of near) {
      const v = this.voices.find((x) => x.drone === h.id) ?? this.voices.find((x) => x.drone === null);
      if (!v) continue;
      v.drone = h.id;
      v.steer(h, d);
    }
  }
}
