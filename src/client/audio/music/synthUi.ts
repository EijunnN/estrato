import type { Audio, AudioBus } from "../Audio";
import { release } from "../feel/mix";
import type { UiSound } from "../sfx";

/**
 * Analog Synthwave UI & feedback sounds: resonant filter sweeps, detuned sawtooth unisons and stereo echoes
 * replacing dry beeps for the R·I·G hologram, scanner pulse, pings and technology/phase unlocks.
 */

interface VoiceOpts {
  freq: number;
  slideTo?: number;
  dur: number;
  gain: number;
  cutoff: number;
  cutoffTo: number;
  q?: number;
  delay?: number;
  detune?: number;
  wave?: OscillatorType;
  pan?: number;
}

function synthVoice(bus: AudioBus, o: VoiceOpts) {
  const { ctx } = bus;
  const t = ctx.currentTime + (o.delay ?? 0);
  if (!bus.budget.take(ctx.currentTime, t - ctx.currentTime + o.dur + 0.04, o.detune ? 2 : 1)) return;
  const f = new BiquadFilterNode(ctx, { type: "lowpass", frequency: Math.max(80, o.cutoff), Q: o.q ?? 2.4 });
  f.frequency.setValueAtTime(Math.max(80, o.cutoff), t);
  f.frequency.exponentialRampToValueAtTime(Math.max(80, o.cutoffTo), t + o.dur);

  const g = new GainNode(ctx, { gain: 0.0001 });
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(Math.max(0.0005, o.gain), t + Math.min(0.014, o.dur * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);

  const dest = o.pan ? new StereoPannerNode(ctx, { pan: o.pan }) : null;
  f.connect(g);
  if (dest) g.connect(dest).connect(bus.master);
  else g.connect(bus.master);

  const spread = o.detune ?? 0;
  const detunes = spread > 0 ? [-spread, spread] : [0];
  for (const d of detunes) {
    const osc = new OscillatorNode(ctx, { type: o.wave ?? "sawtooth", frequency: o.freq, detune: d });
    if (o.slideTo) {
      osc.frequency.setValueAtTime(o.freq, t);
      osc.frequency.exponentialRampToValueAtTime(o.slideTo, t + o.dur);
    }
    osc.connect(f);
    release(osc, f, g, ...(dest ? [dest] : []));
    osc.start(t);
    osc.stop(t + o.dur + 0.03);
  }
}

export function playSynthUi(a: Audio, kind: UiSound) {
  const bus = a.bus();
  if (!bus) return;
  const V = (o: VoiceOpts) => synthVoice(bus, o);

  if (kind === "open") {
    // R·I·G hologram boot: warm detuned fifth with rising resonant filter + airy sweep.
    V({ freq: 220, dur: 0.26, gain: 0.035, cutoff: 320, cutoffTo: 2400, detune: 8, q: 3 });
    V({ freq: 329.6, dur: 0.28, gain: 0.032, cutoff: 420, cutoffTo: 3000, delay: 0.045, detune: 7, q: 2.8 });
    V({ freq: 493.9, dur: 0.34, gain: 0.025, cutoff: 700, cutoffTo: 3400, delay: 0.09, wave: "triangle" });
    a.burst({ type: "bandpass", freq: 1400, sweepTo: 4200, dur: 0.22, gain: 0.025, q: 2.2 });
    return;
  }
  if (kind === "close") {
    V({ freq: 392, slideTo: 293.7, dur: 0.16, gain: 0.03, cutoff: 2100, cutoffTo: 260, detune: 6 });
    V({ freq: 220, dur: 0.2, gain: 0.028, cutoff: 1400, cutoffTo: 200, delay: 0.04, wave: "triangle" });
    return;
  }
  if (kind === "hover") {
    V({ freq: 1320, dur: 0.045, gain: 0.011, cutoff: 2600, cutoffTo: 700, q: 1.5, wave: "triangle" });
    return;
  }
  if (kind === "click") {
    // Analog synth pluck blip instead of a harsh raw square wave.
    V({ freq: 660, slideTo: 880, dur: 0.065, gain: 0.034, cutoff: 3400, cutoffTo: 520, q: 3.4 });
    return;
  }
  if (kind === "error") {
    // Brassy vintage synth dissonant drop.
    V({ freq: 185, slideTo: 155, dur: 0.17, gain: 0.05, cutoff: 1100, cutoffTo: 240, detune: 11, q: 2.8 });
    V({ freq: 146.8, slideTo: 123.5, dur: 0.22, gain: 0.05, cutoff: 950, cutoffTo: 200, delay: 0.09, detune: 12 });
    return;
  }
  if (kind === "done") {
    // Warm Maj7 synth chime (A4 -> C#5 -> E5 -> G#5).
    for (const [i, freq] of [440, 554.4, 659.3, 830.6].entries()) {
      V({
        freq,
        dur: 0.28,
        gain: 0.028,
        cutoff: 2800,
        cutoffTo: 480,
        delay: i * 0.065,
        detune: 5,
        pan: (i - 1.5) * 0.25,
      });
    }
    return;
  }
  if (kind === "scan") {
    // Deep synthwave orbital radar pulse + stereo-panned harmonic echoes.
    V({ freq: 110, slideTo: 55, dur: 0.55, gain: 0.08, cutoff: 520, cutoffTo: 110, wave: "triangle", q: 1.5 });
    a.burst({ type: "bandpass", freq: 2400, sweepTo: 420, q: 5.5, dur: 0.95, gain: 0.045 });
    const pings = [
      [587.3, 0, 0.05, 0],
      [880, 0.16, 0.036, -0.45],
      [880, 0.44, 0.022, 0.45],
      [1174.7, 0.72, 0.013, -0.35],
    ] as const;
    for (const [freq, delay, gain, pan] of pings) {
      V({ freq, dur: 0.48, gain, cutoff: 3200, cutoffTo: 420, delay, detune: 6, q: 3.2, pan });
    }
    return;
  }
  if (kind === "unlock") {
    // Epic Vangelis / Juno synthwave fanfare: deep sub + rising Maj9 arpeggio + blooming lush chord.
    V({ freq: 110, dur: 2.2, gain: 0.065, cutoff: 220, cutoffTo: 820, detune: 6, q: 1.6 });
    const arp = [220, 329.6, 440, 554.4, 659.3, 880];
    arp.forEach((freq, i) => {
      V({
        freq,
        dur: 0.65,
        gain: 0.032,
        cutoff: 3200,
        cutoffTo: 560,
        delay: i * 0.085,
        detune: 7,
        pan: (i - 2.5) * 0.22,
      });
    });
    for (const [i, freq] of [220, 329.6, 440, 554.4, 659.3, 987.8].entries()) {
      V({
        freq,
        dur: 1.9,
        gain: 0.022,
        cutoff: 420,
        cutoffTo: 3400,
        delay: 0.48,
        detune: 9,
        q: 1.8,
        pan: (i % 2 ? 1 : -1) * 0.35,
      });
    }
    a.burst({ type: "highpass", freq: 5200, dur: 1.3, gain: 0.018, attack: 0.35 });
    return;
  }
  // mark (co-op ping): crystalline synth fifth with echo.
  V({ freq: 880, dur: 0.16, gain: 0.032, cutoff: 3600, cutoffTo: 650, detune: 5, pan: -0.2 });
  V({ freq: 1318.5, dur: 0.24, gain: 0.028, cutoff: 3600, cutoffTo: 520, delay: 0.065, detune: 6, pan: 0.25 });
}
