import type { Audio } from "../audio/Audio";
import { radioPulse } from "./campaignAudio";

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

/** Seconds a transmission stays up, and the gap before the next one. */
const SHOW = 5.2;
const GAP = 0.45;

/**
 * Orbital Control's transmissions: a compact band under the compass, one message at a time (~5 s each, queued), each
 * opened with a short radio pulse. Never pauses or blocks the player; hidden in sandbox rooms.
 */
export class CommsBand {
  private readonly band = $("#comms");
  private readonly text = $("#comms-text");
  private readonly queue: string[] = [];
  private left = 0;
  private gap = 0;
  muted = false;

  constructor(private readonly audio: Audio) {}

  say(text: string) {
    if (this.muted || this.queue.includes(text)) return;
    this.queue.push(text);
  }

  update(dt: number) {
    if (this.left > 0) {
      this.left -= dt;
      if (this.left <= 0) {
        this.band.classList.remove("on");
        this.gap = GAP;
      }
      return;
    }
    this.gap -= dt;
    const next = this.gap <= 0 ? this.queue.shift() : undefined;
    if (!next) return;
    this.text.textContent = next;
    this.band.classList.add("on");
    this.left = SHOW;
    radioPulse(this.audio);
  }
}
