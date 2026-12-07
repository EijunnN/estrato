import { FIXED_DT } from "../../shared/data/constants";

export interface LoopHandlers {
  /** Deterministic simulation step at FIXED_DT. */
  fixed(dt: number): void;
  /** Per-frame update; alpha = interpolation factor between last two fixed steps. */
  frame(dt: number, alpha: number): void;
}

/** Fixed-timestep simulation with interpolated rendering. */
export class Loop {
  private acc = 0;
  private last = 0;
  private raf = 0;
  frameMs = 16.7;

  constructor(private readonly h: LoopHandlers) {}

  start() {
    this.last = performance.now();
    const tick = (now: number) => {
      this.raf = requestAnimationFrame(tick);
      // rAF timestamps are frame-start times and can precede `last` → clamp negatives.
      let dt = Math.max(0, (now - this.last) / 1000);
      this.last = Math.max(now, this.last);
      if (dt > 0.25) dt = 0.25; // tab was hidden; avoid spiral of death
      this.frameMs += (dt * 1000 - this.frameMs) * 0.05;
      this.acc += dt;
      let steps = 0;
      while (this.acc >= FIXED_DT && steps < 8) {
        this.h.fixed(FIXED_DT);
        this.acc -= FIXED_DT;
        steps++;
      }
      if (steps === 8) this.acc = 0;
      this.h.frame(dt, this.acc / FIXED_DT);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() {
    cancelAnimationFrame(this.raf);
  }
}
