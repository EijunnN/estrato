import { getLocale, type Locale } from "../../shared/i18n/locale";
import type { Audio } from "../audio/Audio";
import { release } from "../audio/feel/mix";
import type { Line } from "./lines";

/** Where a line's clip lives: the Spanish ones at the root (as before the game spoke English), each other language in its folder. */
export const clipUrl = (id: Line, locale: Locale) =>
  locale === "es" ? `/assets/aura/${id}.mp3?v=3` : `/assets/aura/${locale}/${id}.mp3?v=1`;

export class Voice {
  private lang = getLocale();
  private pending?: AbortController;
  private current?: AudioBufferSourceNode;
  private fade?: GainNode;
  private request = 0;
  private gain = -1;
  get busy() {
    return !!this.pending || !!this.current;
  }
  constructor(private audio: Audio) {}
  /** Called every frame: keeps the level, and falls silent if the language changed mid-sentence (never one language heard under the other's subtitle). */
  volume(level: number) {
    if (this.lang !== getLocale()) {
      this.lang = getLocale();
      this.stop();
    }
    const bus = this.audio.bus();
    if (!bus || this.gain === level) return;
    this.gain = level;
    bus.narration.gain.setTargetAtTime(level, bus.ctx.currentTime, 0.02);
    if (!level) this.stop();
  }
  stop() {
    this.request++;
    this.pending?.abort();
    this.pending = undefined;
    if (this.current && this.fade) {
      const now = this.current.context.currentTime;
      this.fade.gain.setTargetAtTime(0, now, 0.009);
      this.current.stop(now + 0.05);
      this.fade = undefined;
    }
    this.current = undefined;
    const b = this.audio.bus();
    if (b) b.duck.gain.setTargetAtTime(1, b.ctx.currentTime, 0.32);
  }
  async play(id: Line) {
    this.stop();
    const b = this.audio.bus();
    if (!b || this.gain <= 0) return;
    const { ctx, duck, narration } = b;
    const token = this.request;
    const abort = new AbortController();
    this.pending = abort;
    const cancel = () => abort.abort();
    b.cleanup.add(cancel);
    try {
      const res = await fetch(clipUrl(id, this.lang), { signal: abort.signal, cache: "force-cache" });
      if (!res.ok) return;
      const data = await ctx.decodeAudioData(await res.arrayBuffer());
      if (token !== this.request || ctx.state !== "running" || abort.signal.aborted) return;
      const src = new AudioBufferSourceNode(ctx, { buffer: data });
      const radio = new BiquadFilterNode(ctx, { type: "peaking", frequency: 2300, gain: 1.8, Q: 0.8 });
      this.fade = ctx.createGain();
      src.connect(radio).connect(this.fade).connect(narration);
      release(src, radio, this.fade);
      src.onended = () => {
        if (this.current === src) {
          this.current = undefined;
          this.fade = undefined;
          this.stop();
        }
      };
      this.current = src;
      duck.gain.setTargetAtTime(0.48, ctx.currentTime, 0.09);
      src.start(ctx.currentTime + 0.09);
    } catch {
      // Captions remain available if the clip cannot be fetched or decoded.
    } finally {
      b.cleanup.delete(cancel);
      if (this.pending === abort) this.pending = undefined;
    }
  }
}
