import type { Report } from "../../../shared/industry/state";
import type { Session } from "../../session/Session";
import { activeSeconds, blank, type History, read, record } from "./history";
export class Journal {
  data?: History;
  failed = false;
  private key: string;
  private listeners?: AbortController;
  private activity = 0;
  private previous = 0;
  private lastWrite = 0;
  private join = true;
  constructor(private s: Session) {
    this.key = JSON.stringify(["estrato.log.1", s.map.world.seed, s.room, s.self.name]);
    try {
      this.data = read(localStorage.getItem(this.key));
    } catch {
      this.failed = true;
    }
    if (this.data) this.listen();
    s.net.on("disconnected", () => {
      this.flush();
      this.listeners?.abort();
      this.data = undefined;
    });
  }
  enable() {
    if (this.data) return;
    this.data = blank();
    this.join = true;
    this.flush();
    if (!this.failed) this.listen();
  }
  clear() {
    this.listeners?.abort();
    this.data = undefined;
    try {
      localStorage.removeItem(this.key);
      this.failed = false;
    } catch {
      this.failed = true;
    }
  }
  private listen() {
    const a = new AbortController();
    this.listeners = a;
    const signal = a.signal;
    const touch = () => {
      this.activity = performance.now();
    };
    this.activity = this.previous = performance.now();
    for (const event of ["pointermove", "pointerdown", "wheel", "keydown"])
      window.addEventListener(event, touch, { capture: true, passive: true, signal });
    const suspend = () => {
      this.activity = -Infinity;
      this.flush();
    };
    window.addEventListener("blur", suspend, { signal });
    window.addEventListener("pagehide", suspend, { signal });
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) suspend();
      },
      { signal },
    );
    window.addEventListener(
      "storage",
      (e) => {
        if ((e.key === this.key || e.key === null) && !e.newValue) {
          this.data = undefined;
          a.abort();
        }
      },
      { signal },
    );
    const interval = window.setInterval(() => this.tick(), 1000);
    signal.addEventListener("abort", () => clearInterval(interval));
  }
  private tick() {
    const h = this.data;
    if (!h) return;
    const now = performance.now();
    const seconds = activeSeconds(now, this.previous, this.activity, !document.hidden && document.hasFocus());
    this.previous = now;
    if (!seconds) return;
    record(h, this.s.campaign.phase, Date.now(), seconds, this.s.hasCrew(), this.join);
    this.join = false;
    if (now - this.lastWrite >= 10000) this.flush();
  }
  report(next: Report) {
    const before = this.s.industry,
      h = this.data;
    if (!h || !before || document.hidden || !document.hasFocus() || performance.now() - this.activity > 60000) return;
    if (next.step > before.step) h.projects++;
    if (next.step === before.step && before.active && next.active && before.streak > next.streak) h.broken++;
    if (!before.received && next.received && h.first === undefined) h.first = h.solo + h.coop;
  }
  private flush() {
    if (!this.data) return;
    try {
      localStorage.setItem(this.key, JSON.stringify(this.data));
      this.failed = false;
      this.lastWrite = performance.now();
    } catch {
      this.failed = true;
      this.listeners?.abort();
    }
  }
}
