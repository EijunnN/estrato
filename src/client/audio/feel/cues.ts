import type { Input } from "../../core/Input";
import type { Audio } from "../Audio";

export const clicks = {
  snap: [420, 630, 0.084, 0.023],
  rotate: [286, 429, 0.115, 0.04],
  variant: [396, 594, 0.15, 0.04],
  lock: [245, 735, 0.19, 0.05],
  unlock: [490, 245, 0.125, 0.045],
  move: [323, 404, 0.074, 0.033],
  stamp: [138, 554, 0.48, 0.084],
  structure_swap: [196, 392, 0.26, 0.068],
  build_inline: [294, 587, 0.21, 0.066],
  mass_dismantle: [247, 123, 0.37, 0.08],
  pickup: [640, 960, 0.14, 0.038],
  alert: [554, 440, 0.35, 0.044],
} as const;
export function cue(a: Audio, key: keyof typeof clicks) {
  const [low, high, dur, gain] = clicks[key];
  a.tone(low, dur, gain, "triangle");
  a.tone(high, dur * 0.76, gain * 0.72, "sine", undefined, dur * 0.31);
  a.burst({ type: "bandpass", freq: low * 4, dur: dur * 0.7, gain: gain * 2 });
}

export class Detents {
  private previous = "";
  private locked = false;
  private last = -1;
  update(a: Audio, input: Input, locked: boolean, snap = "", variant = false) {
    const now = performance.now();
    if (this.locked !== locked) cue(a, locked ? "lock" : "unlock");
    else if (input.pressed("rotate")) cue(a, "rotate");
    else if (variant) cue(a, "variant");
    else if (
      locked &&
      (["nudgeLeft", "nudgeRight", "nudgeFwd", "nudgeBack", "raise", "lower"] as const).some((k) => input.pressed(k))
    )
      cue(a, "move");
    else if (!locked && snap && snap !== this.previous && now - this.last > 145) {
      cue(a, "snap");
      this.last = now;
    }
    this.previous = snap;
    this.locked = locked;
  }
}
