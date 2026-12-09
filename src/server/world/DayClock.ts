import type { ServerMsg } from "../../shared/net/protocol";
import { advanceDay, DAY_START, DAY_SYNC, sunFactor, wrapDay } from "../../shared/world/dayCycle";

/**
 * The room's solar clock: advanced every tick, saved with the room, sent in the welcome and resent every DAY_SYNC
 * seconds so every player shares the same hour (clients run it on their own in between).
 */
export class DayClock {
  time = DAY_START;
  private syncIn = DAY_SYNC;

  /** Sunlight on solar panels now, 0..1. */
  sun(): number {
    return sunFactor(this.time);
  }

  tick(dt: number, broadcast: (m: ServerMsg) => void) {
    this.time = advanceDay(this.time, dt);
    this.syncIn -= dt;
    if (this.syncIn > 0) return;
    this.syncIn = DAY_SYNC;
    broadcast({ t: "day", time: this.time });
  }

  /** A saved clock (saves from before it, v1–v8, start in the morning). */
  load(saved: unknown) {
    this.time = typeof saved === "number" ? wrapDay(saved) : DAY_START;
  }
}
