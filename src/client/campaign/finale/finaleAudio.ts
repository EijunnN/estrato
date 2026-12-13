import type { Vector3 } from "three";
import type { Audio } from "../../audio/Audio";
import { release } from "../../audio/feel/mix";

function sweep(audio: Audio, start: number, end: number, duration: number, volume: number, type: OscillatorType) {
  const bus = audio.bus();
  if (!bus) return;
  const { ctx, master } = bus;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(start, t);
  o.frequency.exponentialRampToValueAtTime(end, t + duration);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + duration * 0.72);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  o.connect(g).connect(master);
  o.start(t);
  release(o, g);
  o.stop(t + duration);
}

export function finaleAudio(audio: Audio, pos: Vector3, prev: number, t: number) {
  const crosses = (s: number) => prev < s && t >= s && t - s < 1;
  if (crosses(0)) {
    for (const hz of [91, 122]) audio.tone(hz, 3.5, 0.15, "triangle", pos);
    sweep(audio, 52, 740, 6, 0.115, "triangle");
  }
  if (t >= 1 && t < 6 && Math.floor(t) > Math.floor(prev)) {
    audio.tone(740, 0.45, 0.062);
    audio.tone(1480, 0.25, 0.025);
  }
  if (crosses(6)) {
    audio.tone(44, 3, 0.62, "sine", pos);
    audio.burst({ pos, type: "lowpass", freq: 1800, sweepTo: 120, dur: 2.4, gain: 1.5 });
    // The shared noise buffer lasts one second. Overlap short spatial grains.
    for (let i = 0; i < 26; i++)
      audio.burst(
        { pos, type: "lowpass", freq: 680 - i * 13, sweepTo: 110, dur: 0.8, attack: 0.19, gain: 0.9 - i * 0.026 },
        i * 0.29,
      );
  }
  if (crosses(14)) {
    audio.burst({ type: "highpass", freq: 2100, dur: 0.85, gain: 0.28 });
    audio.tone(98, 1.6, 0.22);
    sweep(audio, 277, 1661, 6.8, 0.08, "sine");
  }
  if (crosses(21)) {
    const bus = audio.bus();
    if (bus) {
      const g = bus.music.gain,
        t = bus.ctx.currentTime,
        volume = g.value;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(volume * 0.46, t, 0.14);
      g.setTargetAtTime(volume, t + 4, 1);
    }
    for (const [i, f] of [185, 233.082, 277.183, 349.228, 369.994, 739.989].entries()) {
      audio.tone(f, 8, 0.09 - i * 0.009, "triangle", undefined, i * 0.135);
      audio.tone(f * 2.003, 9, 0.028, "sine", undefined, 0.28 + i * 0.14);
    }
  }
}
