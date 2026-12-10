import type { Audio } from "../Audio";
import { ARP_MASK, BASS_PATTERN, midiHz, musicMood, PHRASE_CHORDS, PROGRESSIONS, silenceDuration } from "./chords";
import { createSynthBus, playArpPluck, playBassPulse, playPadChord, type SynthBus, syncDelayTempo } from "./synthFx";

/** Lookahead window (s) so Web Audio schedules notes tightly regardless of frame rate jitter. */
const LOOKAHEAD = 0.22;
/** Brief warm breath before the first synth chord enters on landing (s). */
const INTRO_WAIT = 2.5;
/** Steps per chord (16 eighth-notes = 8 beats). */
const STEPS_PER_CHORD = 16;

/**
 * Procedural Space-Synth / Synthwave music engine.
 * Runs live on top of `AudioBus.music`, shifts seamlessly between Day, Night and Toxic moods,
 * and breathes naturally with silent pauses between musical phrases so it complements the factory.
 */
export class SynthMusic {
  private synth: SynthBus | null = null;
  private nextStepTime = 0;
  private step = 0;
  private chordIndex = 0;
  private phraseIndex = 0;
  private arpNote = 0;
  private restingUntil = 0;

  constructor(private readonly audio: Audio) {}

  update(night: number, toxic: number) {
    const bus = this.audio.bus();
    if (!bus) return;
    const now = bus.ctx.currentTime;
    if (!this.synth) {
      this.synth = createSynthBus(bus);
      this.restingUntil = now + INTRO_WAIT;
      this.nextStepTime = this.restingUntil;
    }

    const mood = musicMood(night, toxic);
    syncDelayTempo(this.synth, mood.bpm, now);

    // If the tab was backgrounded, jump forward instead of firing a burst of missed notes.
    if (this.nextStepTime < now - 0.5) {
      this.nextStepTime = now + 0.1;
      this.step = 0;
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
    const prog = PROGRESSIONS[mood.theme];
    const chord = prog[this.chordIndex % prog.length]!;
    const chordDur = eighth * STEPS_PER_CHORD;

    // Step 0 of each chord: bloom a warm detuned analog pad chord.
    if (this.step === 0) {
      const freqs = chord.pad.map(midiHz);
      playPadChord(synth, freqs, at, chordDur, mood.padCutoff, mood.padGain * 0.62);
    }

    // Classic eighth-note pulsing synthwave bass (swells in gently on the first chord of each phrase).
    const bassVel = BASS_PATTERN[this.step] ?? 0;
    const phraseIn = this.chordIndex === 0 ? 0.45 + 0.55 * (this.step / STEPS_PER_CHORD) : 1;
    if (bassVel > 0 && mood.bassGain > 0.05) {
      const octShift = this.step % 4 === 2 && mood.theme === "night" ? 12 : 0;
      playBassPulse(
        synth,
        midiHz(chord.bass + octShift),
        at,
        eighth * 0.85,
        mood.bassCutoff * (0.85 + 0.3 * bassVel),
        mood.bassGain * bassVel * phraseIn * 0.42,
      );
    }

    // Sparse, stereo-panned glassy analog arpeggio through the ping-pong delay.
    const arpVel = ARP_MASK[mood.theme][this.step] ?? 0;
    if (arpVel > 0 && mood.arpGain > 0.05) {
      const note = chord.arp[this.arpNote % chord.arp.length]!;
      const pan = Math.sin(this.arpNote * 1.15) * 0.55;
      playArpPluck(synth, midiHz(note), at, eighth * 1.4, mood.arpCutoff, mood.arpGain * arpVel * 0.34, pan);
      this.arpNote++;
    }

    this.step++;
    if (this.step >= STEPS_PER_CHORD) {
      this.step = 0;
      this.chordIndex++;
      if (this.chordIndex >= PHRASE_CHORDS) {
        this.chordIndex = 0;
        this.phraseIndex++;
        this.restingUntil = at + eighth + silenceDuration(this.phraseIndex);
        this.nextStepTime = this.restingUntil - eighth;
      }
    }
  }

  dispose() {
    this.synth?.dispose();
    this.synth = null;
  }
}
