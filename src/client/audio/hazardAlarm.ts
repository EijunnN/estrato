import type { HealthState } from "../../shared/net/protocol";
import type { Audio } from "./Audio";

/**
 * Toxic air or radiation without a respirator: Geiger-counter crackle (faster as health
 * falls) and a two-tone alarm every couple of seconds. Silent in clean or
 * filtered air, apart from one soft blip when the filter starts working.
 */
export class HazardAlarm {
  private clickIn = 0;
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
    this.clickIn -= dt;
    while (this.clickIn <= 0) {
      // Random Geiger ticks: 6–20 per second (twice as busy near uranium or a reactor).
      this.clickIn += -Math.log(1 - Math.random()) / ((6 + urgency * 14) * (radiation ? 2 : 1));
      this.audio.burst({ type: "highpass", freq: 3200 + Math.random() * 2000, dur: 0.012, gain: 0.09 });
    }
    this.alarmIn -= dt;
    if (this.alarmIn > 0) return;
    this.alarmIn = 2.2 - urgency * 1.1;
    this.audio.tone(740, 0.18, 0.045, "square");
    this.audio.tone(520, 0.24, 0.045, "square", undefined, 0.2);
  }
}
