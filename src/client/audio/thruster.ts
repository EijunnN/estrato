import type { Audio } from "./Audio";
import { release } from "./feel/mix";

/**
 * The jetpack's roar while it fires: band-passed noise (the jet) over a low rumble, faded in and out so it starts
 * and cuts softly. Built on the first frame the audio runs; `update` every frame.
 */
export class Thruster {
  private gain: GainNode | null = null;
  private level = 0;

  constructor(private readonly audio: Audio) {}

  update(dt: number, on: boolean) {
    const target = on ? 1 : 0;
    this.level += (target - this.level) * Math.min(1, dt * (on ? 9 : 6));
    if (this.level < 0.002 && !this.gain) return;
    const g = this.gain ?? this.build();
    if (!g) return;
    const wobble = 0.92 + 0.08 * Math.sin(performance.now() * 0.031);
    g.gain.setTargetAtTime(this.level * 0.32 * wobble, g.context.currentTime, 0.03);
  }

  private build(): GainNode | null {
    const bus = this.audio.bus();
    if (!bus) return null;
    const { ctx, master, noise } = bus;
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(master);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const jet = ctx.createBiquadFilter();
    jet.type = "bandpass";
    jet.frequency.value = 900;
    jet.Q.value = 0.6;
    const hiss = ctx.createBiquadFilter();
    hiss.type = "highpass";
    hiss.frequency.value = 2800;
    const hissGain = ctx.createGain();
    hissGain.gain.value = 0.25;
    src.connect(jet).connect(out);
    src.connect(hiss).connect(hissGain).connect(out);
    const rumble = ctx.createOscillator();
    rumble.type = "sawtooth";
    rumble.frequency.value = 46;
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 140;
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.55;
    rumble.connect(low).connect(rumbleGain).connect(out);
    release(src, jet, hiss, hissGain, out);
    release(rumble, low, rumbleGain);
    src.start();
    rumble.start();
    this.gain = out;
    return out;
  }
}
