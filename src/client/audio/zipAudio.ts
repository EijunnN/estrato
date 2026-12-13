import type { Audio } from "./Audio";
import { release } from "./feel/mix";

/**
 * The zipline's sound while riding: the pulley's hiss on the cable (band-passed noise rising with speed) over an
 * electric hum, louder and crackling on a cable that carries power. Built on the first frame it is needed.
 */
export class ZipAudio {
  private out: GainNode | null = null;
  private hiss: BiquadFilterNode | null = null;
  private hum: GainNode | null = null;
  private level = 0;

  constructor(private readonly audio: Audio) {}

  /** `speed`: m/s along the cable (0 when not riding); `live`: the cable carries power. */
  update(dt: number, speed: number, live: boolean) {
    const target = speed > 0 ? Math.min(1, 0.45 + speed / 40) : 0;
    this.level += (target - this.level) * Math.min(1, dt * 8);
    if (this.level < 0.002 && !this.out) return;
    if (!this.out && !this.build()) return;
    const now = this.out?.context.currentTime ?? 0;
    const crackle = live && Math.random() < 0.08 ? 1.6 : 1;
    this.out?.gain.setTargetAtTime(this.level * 0.3 * crackle, now, 0.03);
    this.hiss?.frequency.setTargetAtTime(1400 + speed * 90, now, 0.05);
    this.hum?.gain.setTargetAtTime(live ? 0.5 : 0.12, now, 0.1);
  }

  private build(): boolean {
    const bus = this.audio.bus();
    if (!bus) return false;
    const { ctx, master, noise } = bus;
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(master);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const hiss = ctx.createBiquadFilter();
    hiss.type = "bandpass";
    hiss.Q.value = 1.4;
    src.connect(hiss).connect(out);
    const hum = ctx.createGain();
    hum.gain.value = 0;
    for (const [f, g] of [
      [100, 0.6],
      [200, 0.3],
      [300, 0.15],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = f;
      const gain = ctx.createGain();
      gain.gain.value = g;
      osc.connect(gain).connect(hum);
      release(osc, gain, hum);
      osc.start();
    }
    hum.connect(out);
    release(src, hiss, out);
    src.start();
    Object.assign(this, { out, hiss, hum });
    return true;
  }
}
