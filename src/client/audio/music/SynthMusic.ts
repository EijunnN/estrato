import type { Audio } from "../Audio";
import {
  ARP_MASK,
  BASS_PATTERN,
  DRUM_PATTERNS,
  LEAD_STEPS,
  midiHz,
  musicMood,
  PHRASE_CHORDS,
  PROGRESSIONS,
  sectionOf,
  silenceDuration,
} from "./chords";
import { playHat, playKick, playSnare } from "./drums";
import { createSynthBus, type SynthBus, syncDelayTempo } from "./synthFx";
import { playArpPluck, playBassPulse, playLeadNote, playPadChord } from "./voices";

/** Lookahead window (s) so Web Audio schedules beats tightly regardless of frame-rate jitter. */
const LOOKAHEAD = 0.22;
/** Short warm breath before the first pad blooms after entering the world (s). */
const INTRO_WAIT = 2.0;
/** Steps per chord (16 eighth-notes = 8 beats = 2 bars of 4/4). */
const STEPS_PER_CHORD = 16;

/**
 * Procedural Chillsynth / Dreamwave music engine.
 * Evolves through 16-chord song waves (intro → groove → peak with gliding lead → outro → calm breather)
 * on top of `AudioBus.music`, adapting cleanly between Day, Night and Toxic moods.
 */
export class SynthMusic {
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

    // If the tab was backgrounded, jump forward cleanly instead of firing a burst of missed notes.
    if (this.nextStepTime < now - 0.5) {
      this.nextStepTime = now + 0.1;
      this.step = 0;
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
    const prog = PROGRESSIONS[mood.theme];
    const chord = prog[this.chordIndex % prog.length]!;
    const sec = sectionOf(this.chordIndex);
    const chordDur = eighth * STEPS_PER_CHORD;

    // Step 0 of each chord: lush tape-warm analog pad chord (sidechain-pumped when kick enters).
    if (this.step === 0 && sec.pad > 0) {
      playPadChord(synth, chord.pad.map(midiHz), at, chordDur, mood.padCutoff, mood.padGain * sec.pad * 0.6);
    }

    // 80s Chillsynth percussion (kick pumps the pads; snare has soft gated reverb; silky hats).
    if (sec.drums > 0 && mood.drumGain > 0.05) {
      const k = DRUM_PATTERNS.kick[this.step] ?? 0;
      const s = DRUM_PATTERNS.snare[this.step] ?? 0;
      const h = DRUM_PATTERNS.hat[this.step] ?? 0;
      const dGain = mood.drumGain * sec.drums;
      if (k > 0) playKick(synth, at, dGain * k * 0.62, mood.duck * sec.drums * (k > 0.6 ? 1 : 0.45));
      if (s > 0 && sec.snare > 0) playSnare(synth, at, dGain * sec.snare * s * 0.34);
      if (h > 0) playHat(synth, at, dGain * h * 0.11, this.step % 4 === 2);
    }

    // Driving eighth-note analog bass (swells in smoothly during intro, full octave bounce at night).
    const bassVel = BASS_PATTERN[this.step] ?? 0;
    if (bassVel > 0 && sec.bass > 0 && mood.bassGain > 0.05) {
      const oct = this.step % 4 === 2 && mood.theme !== "toxic" ? 12 : 0;
      playBassPulse(
        synth,
        midiHz(chord.bass + oct),
        at,
        eighth * 0.86,
        mood.bassCutoff * (0.85 + 0.3 * bassVel),
        mood.bassGain * sec.bass * bassVel * 0.42,
      );
    }

    // Stereo-panned glassy analog arpeggio through the ping-pong tape delay.
    const arpVel = ARP_MASK[mood.theme][this.step] ?? 0;
    if (arpVel > 0 && sec.arp > 0 && mood.arpGain > 0.05) {
      const note = chord.arp[this.arpNote % chord.arp.length]!;
      const pan = Math.sin(this.arpNote * 1.15) * 0.58;
      playArpPluck(synth, midiHz(note), at, eighth * 1.35, mood.arpCutoff, mood.arpGain * sec.arp * arpVel * 0.3, pan);
      this.arpNote++;
    }

    // Nostalgic gliding Dreamwave synth lead during Peak (and soft echo into Outro).
    const leadSlot = LEAD_STEPS.indexOf(this.step);
    if (leadSlot >= 0 && sec.lead > 0 && mood.leadGain > 0.05) {
      const midi = chord.lead[leadSlot % chord.lead.length] ?? 0;
      if (midi > 0) {
        const hz = midiHz(midi);
        playLeadNote(synth, hz, this.lastLeadHz, at, eighth * 3.4, mood.leadCutoff, mood.leadGain * sec.lead * 0.24);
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

  dispose() {
    this.synth?.dispose();
    this.synth = null;
  }
}
