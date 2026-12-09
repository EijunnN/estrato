import { dayClock, sunHeight } from "../../../shared/world/dayCycle";

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

/** What the suit shows above the health bar: the room's solar clock and, with a jetpack on, its charge. */
export class SuitHud {
  private readonly root = $("#suit");
  private readonly icon = $("#clock-icon");
  private readonly clock = $("#clock-time");
  private readonly bar = $("#jet-bar > i");
  private last = "";

  /** `day`: the room's hour; `jet`: the jetpack's charge 0..1, or null without one; `burning`: firing it now. */
  set(day: number, jet: number | null, burning: boolean) {
    const night = sunHeight(day) <= 0;
    const time = dayClock(day);
    const fill = jet === null ? -1 : Math.round(jet * 100);
    const key = `${time}|${night}|${fill}|${burning}`;
    if (key === this.last) return;
    this.last = key;
    this.clock.textContent = time;
    this.icon.textContent = night ? "☾" : "☀";
    this.root.classList.toggle("night", night);
    this.root.classList.toggle("jet", jet !== null);
    this.root.classList.toggle("burning", burning);
    this.root.classList.toggle("empty", jet !== null && jet < 0.05);
    if (jet !== null) this.bar.style.transform = `scaleX(${Math.max(0, Math.min(1, jet))})`;
  }
}
