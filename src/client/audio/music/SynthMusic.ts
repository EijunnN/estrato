import type { Audio } from "../Audio";
import {
  ARP_MASK,
  DRUM_PATTERNS,
  type MusicTheme,
  midiHz,
  musicMood,
  PHRASE_CHORDS,
  sectionOf,
  silenceDuration,
} from "./chords";
import { playHat, playKick, playSnare, swell } from "./drums";
import { approach, bassAt, score } from "./score";
import { createSynthBus, type SynthBus, syncDelayTempo } from "./synthFx";
import { playArpPluck, playBassPulse, playLeadNote, playPadChord } from "./voices";

/** Lookahead window (s) so Web Audio schedules beats tightly regardless of frame-rate jitter. */
const LOOKAHEAD = 0.55;
/** Short warm breath before the first pad blooms after entering the world (s). */
const INTRO_WAIT = 1.2;
/** Steps per chord (16 eighth-notes = 8 beats = 2 bars of 4/4). */
const STEPS_PER_CHORD = 16;

/**
 * Procedural Chillsynth / Dreamwave music engine.
 * Evolves through 16-chord song waves (lush intro → 80s groove → soaring syncopated lead peak → dreamy outro)
 * on top of `AudioBus.music`, adapting smoothly between Day, Night and Toxic moods.
 */
export class SynthMusic {
  private theme: MusicTheme = "day";
  private lastTime = -1;
  private night = 0;
  private toxic = 0;
  private chord = score("day", 0, 0);
  private timer?: number;
  private targets: [number, number] = [0, 0];
  private synth: SynthBus | null = null;
  private nextStepTime = 0;
  private step = 0;
  private chordIndex = 0;
  private phraseIndex = 0;
  private arpNote = 0;
  private lastLeadHz: number | null = null;
  private restingUntil = 0;

  constructor(private readonly audio: Audio) {}

  update(night: number, toxic: number) {
    this.targets[0] = night;
    this.targets[1] = toxic;
    if (!this.synth) this.pump();
  }
  // The transport runs on audio time, even when the renderer drops frames.
  private pump() {
    const [night, toxic] = this.targets;
    const bus = this.audio.bus();
    if (!bus) return;
    const now = bus.ctx.currentTime;
    if (!this.synth) {
      this.synth = createSynthBus(bus);
      this.timer = window.setInterval(() => this.pump(), 80);
      bus.cleanup.add(this.dispose);
      this.restingUntil = now + INTRO_WAIT;
      this.nextStepTime = this.restingUntil;
    }

    const dt = this.lastTime < 0 ? Infinity : now - this.lastTime;
    this.lastTime = now;
    this.night = approach(this.night, night, dt);
    this.toxic = approach(this.toxic, toxic, dt);
    if (this.nextStepTime >= now + LOOKAHEAD) return;
    const mood = musicMood(this.night, this.toxic);
    syncDelayTempo(this.synth, mood.bpm, now);

    // If the tab was backgrounded, jump forward cleanly instead of firing a burst of missed notes.
    if (this.nextStepTime < now - 0.5) {
      this.nextStepTime = now + 0.1;
      this.lastLeadHz = null;
    }
    if (now < this.restingUntil - LOOKAHEAD) return;

    const eighth = 30 / mood.bpm; // half a beat in seconds
    while (this.nextStepTime < now + LOOKAHEAD) {
      if (this.nextStepTime >= this.restingUntil) {
        this.scheduleStep(this.synth, mood, this.nextStepTime, eighth);
      }
      this.nextStepTime += eighth;
    }
  }

  private scheduleStep(synth: SynthBus, mood: ReturnType<typeof musicMood>, at: number, eighth: number) {
    const i = this.chordIndex;
    if (!this.step) {
      if (i % 4 === 0) this.theme = mood.theme;
      this.chord = score(this.theme, i, this.phraseIndex);
      if ([1, 3, 11, 13].includes(i)) swell(synth, at + eighth * 12, eighth * 4);
    }
    const chord = this.chord;
    if (this.step % 2) at += 0.013;
    const sec = sectionOf(this.chordIndex);
    const chordDur = eighth * STEPS_PER_CHORD;

    const bloom = Math.min(1, 0.42 + (this.phraseIndex * 16 + i + this.step / 16) / 25);
    sec.bass *= bloom;
    sec.drums *= bloom;
    sec.arp *= bloom;
    sec.lead *= bloom;
    // Step 0 of each chord: stereo-wide tape-warm Juno pad chord (sidechain-pumped when kick enters).
    if (this.step === 0 && sec.pad > 0) {
      playPadChord(synth, chord.pad.map(midiHz), at, chordDur, mood.padCutoff, mood.padGain * sec.pad * 0.72);
    }

    // 80s Chillsynth percussion (round kick pumping pads, gated-reverb hall snare, silky hats).
    if (sec.drums > 0 && mood.drumGain > 0.05) {
      const k = DRUM_PATTERNS.kick[this.step] ?? 0;
      const s = DRUM_PATTERNS.snare[this.step] ?? 0;
      const h = DRUM_PATTERNS.hat[this.step] ?? 0;
      const dGain = mood.drumGain * sec.drums;
      if (k > 0) playKick(synth, at, dGain * k * 0.68, mood.duck * sec.drums * (k > 0.6 ? 1 : 0.45));
      if (s > 0 && sec.snare > 0) playSnare(synth, at, dGain * sec.snare * s * 0.38);
      if (h > 0 && (this.step % 2 === 0 || i % 3 === 1)) playHat(synth, at, dGain * h * 0.12, this.step % 4 === 2);
    }

    // Rolling eighth-note analog bass with classic octave lift.
    const { velocity: bassVel, length, octave } = bassAt(i + this.phraseIndex, this.step);
    if (bassVel > 0 && sec.bass > 0 && mood.bassGain > 0.05) {
      playBassPulse(
        synth,
        midiHz(chord.bass + octave),
        at,
        eighth * length,
        mood.bassCutoff * (0.58 + 0.42 * Math.sin((i * Math.PI) / 16) + 0.16 * bassVel),
        mood.bassGain * sec.bass * bassVel * 0.48,
      );
    }

    // Shimmering stereo analog arpeggio into both space reverb and ping-pong delay.
    const arpVel = this.step + (i % 3) > 14 ? 0 : (ARP_MASK[this.theme][this.step] ?? 0);
    if (arpVel > 0 && sec.arp > 0 && mood.arpGain > 0.05) {
      const note = chord.arp[this.arpNote % chord.arp.length]!;
      const pan = Math.sin(this.arpNote * 1.15) * 0.62;
      playArpPluck(synth, midiHz(note), at, eighth * 1.35, mood.arpCutoff, mood.arpGain * sec.arp * arpVel * 0.34, pan);
      this.arpNote++;
    }

    // Expressive syncopated Dreamwave synth lead with portamento glide.
    if (sec.lead > 0 && mood.leadGain > 0.05) {
      const hit = chord.lead.find(([s]) => s === this.step);
      if (hit) {
        const [, midi, durSteps] = hit;
        const hz = midiHz(midi);
        playLeadNote(
          synth,
          hz,
          this.lastLeadHz,
          at,
          eighth * (durSteps - 0.15),
          mood.leadCutoff,
          mood.leadGain * sec.lead * 0.34,
        );
        this.lastLeadHz = hz;
      }
    }

    this.step++;
    if (this.step >= STEPS_PER_CHORD) {
      this.step = 0;
      this.chordIndex++;
      if (this.chordIndex >= PHRASE_CHORDS) {
        this.chordIndex = 0;
        this.phraseIndex++;
        this.lastLeadHz = null;
        this.restingUntil = at + eighth + silenceDuration(this.phraseIndex);
        this.nextStepTime = this.restingUntil - eighth;
      }
    }
  }

  dispose = () => {
    window.clearInterval(this.timer);
    this.audio.bus()?.cleanup.delete(this.dispose);
    this.synth?.dispose();
    this.synth = null;
  };
}
