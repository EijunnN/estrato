import type { HealthState } from "../../shared/net/protocol";
import type { Audio } from "./Audio";

/**
 * Toxic air or radiation without a respirator: a two-tone alarm every couple of seconds. Silent in clean or
 * filtered air, apart from one soft blip when the filter starts working.
 */
export class HazardAlarm {
  private alarmIn = 0;
  private wasFiltered = false;

  constructor(private readonly audio: Audio) {}

  update(dt: number, h: HealthState) {
    const radiation = !!h.radiation;
    const danger = (h.toxic || radiation) && !h.filtered;
    if (h.filtered && !this.wasFiltered) {
      this.audio.tone(880, 0.08, 0.03, "sine");
      this.audio.tone(1320, 0.12, 0.025, "sine", undefined, 0.07);
    }
    this.wasFiltered = h.filtered;
    if (!danger) {
      this.alarmIn = 0;
      return;
    }
    const urgency = 1 - h.hp / 100;
    this.alarmIn -= dt;
    if (this.alarmIn > 0) return;
    this.alarmIn = 2.2 - urgency * 1.1;
    this.audio.tone(740, 0.18, 0.045, "square");
    this.audio.tone(520, 0.24, 0.045, "square", undefined, 0.2);
  }
}
