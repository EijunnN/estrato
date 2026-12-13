import type * as THREE from "three";
import type { Machines } from "../machines/Machines";
import type { Audio } from "./Audio";
import { timbreOf, Voice } from "./machineVoice";

/** Voices at once: the nearest working machines get them. */
const VOICES = 7;
/** Heard up to this far (m); the voice fades out over the last stretch so nobody pops in or out. */
const HEAR = 38;
const FADE = 10;
/** Overall level of machine sound under the master. */
const MIX = 0.7;
/** How often voices are reassigned and retuned (s). */
const RETUNE = 0.2;

interface Heard {
  id: number;
  d: number;
}

/**
 * 3D sound for working buildings: a fixed pool of looping HRTF voices on the
 * master bus, handed to the working machines nearest the camera. A voice glides
 * its level with distance and its timbre with load; a machine that stops, or
 * walks out of range, fades out before its voice moves on. Silent until the
 * AudioContext has started (first click), and silent again while it is suspended.
 */
export class MachineAudio {
  private voices: Voice[] = [];
  private retuneIn = 0;
  private readonly near: Heard[] = [];
  private readonly progress = new Map<number, number>();

  constructor(
    private readonly audio: Audio,
    private readonly machines: Machines,
  ) {}

  update(dt: number, eye: THREE.Vector3) {
    const bus = this.audio.bus();
    if (!bus) return;
    if (this.voices.length === 0) this.voices = Array.from({ length: VOICES }, () => new Voice(bus));
    // Press strokes land on their own beat, not on the retune tick.
    for (const v of this.voices) {
      const p = v.machine === null ? undefined : this.machines.placed.get(v.machine);
      if (p?.view.struck) v.thump();
      // A manufacturer welds each time a cycle completes (its progress wraps).
      const was = v.machine === null ? undefined : this.progress.get(v.machine);
      if (p?.state.type === "manufacturer" && was !== undefined && p.state.progress < was - 0.3) v.weld();
      if (p) this.progress.set(p.state.id, p.state.progress);
    }
    this.retuneIn -= dt;
    if (this.retuneIn > 0) return;
    this.retuneIn = RETUNE;
    this.listen(eye);
    const now = bus.ctx.currentTime;
    for (const v of this.voices) if (v.machine !== null && !this.near.some((h) => h.id === v.machine)) v.release();
    for (const h of this.near) {
      const p = this.machines.placed.get(h.id);
      const t = p && timbreOf(p.state.type, p.state.load);
      if (!p || !t) continue;
      const level = MIX * Math.min(1, (HEAR - h.d) / FADE);
      const held = this.voices.find((v) => v.machine === h.id);
      if (held) {
        held.steer(t, level);
        continue;
      }
      const free = this.voices.find((v) => v.machine === null && now >= v.busyUntil);
      free?.take(h.id, t, p.state.x, p.view.group.position.y + 1.5, p.state.z, level);
    }
  }

  /** The nearest working machines in earshot, nearest first, at most one per voice. */
  private listen(eye: THREE.Vector3) {
    this.near.length = 0;
    for (const { state: m, view } of this.machines.placed.values()) {
      if ((!m.working && !(m.type === "roboport" && m.powered && !m.standby)) || !timbreOf(m.type, 0)) continue;
      const d = Math.hypot(m.x - eye.x, view.group.position.y + 1.5 - eye.y, m.z - eye.z);
      if (d < HEAR) this.near.push({ id: m.id, d });
    }
    this.near.sort((a, b) => a.d - b.d);
    this.near.length = Math.min(this.near.length, VOICES);
  }

  dispose() {
    for (const v of this.voices) v.dispose();
    this.voices = [];
  }
}
