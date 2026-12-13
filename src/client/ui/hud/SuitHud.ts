import type { GearState, HealthState } from "../../../shared/net/protocol";
import { dayClock, sunHeight } from "../../../shared/world/dayCycle";

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

/** Health blocks on the bar. */
const SEGMENTS = 20;

export interface SuitReadout {
  /** The room's hour, 0..1. */
  day: number;
  health: HealthState;
  /** The jetpack's charge 0..1, or null without one. */
  jet: number | null;
  /** Firing the jetpack now. */
  burning: boolean;
  gear: GearState;
  /** The suit's lamp is on. */
  light: boolean;
}

/**
 * The R·I·G suit module (bottom left), one panel: the solar clock (sun, dusk or moon and HH:MM), health in blocks that
 * turn green → amber → pulsing red, the J-4's charge while one is worn (brighter while it fires), and a lamp lit for
 * each suit system that is on: respirator, jetpack, zipline, flashlight. Only touches the DOM when the readout changes.
 */
export class SuitHud {
  private readonly root = $("#suit");
  private readonly clock = $("#clock-time");
  private readonly hp = $("#suit-hp");
  private readonly jetBar = $("#jet-bar > i");
  private readonly jetPct = $("#jet-pct");
  private readonly jetTag = $("#suit-jet .tag");
  private readonly blocks: HTMLElement[] = [];
  private readonly lamps = [...document.querySelectorAll<HTMLElement>("#suit-gear [data-gear]")];
  private last = "";

  constructor() {
    const bar = $("#suit-health");
    for (let i = 0; i < SEGMENTS; i++) this.blocks.push(bar.appendChild(document.createElement("i")));
  }

  set(r: SuitReadout) {
    const sun = sunHeight(r.day);
    const phase = sun <= 0 ? "night" : sun < 0.22 ? "dusk" : "day";
    const time = dayClock(r.day);
    const jet = r.jet === null ? -1 : Math.round(Math.max(0, Math.min(1, r.jet)) * 100);
    const on: Record<string, boolean> = {
      face: !!r.gear.face,
      back: !!r.gear.back,
      hands: !!r.gear.hands,
      light: r.light,
    };
    const hp = r.health.hp;
    const key = `${time}|${phase}|${hp}|${jet}|${r.gear.back}|${r.burning}|${Object.values(on).join()}`;
    if (key === this.last) return;
    this.last = key;
    this.clock.textContent = time;
    this.root.dataset.phase = phase;
    this.hp.textContent = String(hp);
    const lit = Math.ceil((hp / 100) * SEGMENTS);
    this.blocks.forEach((b, i) => {
      b.classList.toggle("on", i < lit);
    });
    this.root.dataset.health = hp < 35 ? "low" : hp < 65 ? "mid" : "ok";
    this.root.classList.toggle("jet", jet >= 0);
    this.root.classList.toggle("burning", r.burning);
    this.root.classList.toggle("empty", jet >= 0 && jet < 5);
    if (jet >= 0) {
      this.jetBar.style.transform = `scaleX(${jet / 100})`;
      this.jetPct.textContent = `${jet}%`;
      this.jetTag.textContent = r.gear.back === "hoverpack" ? "G-1" : "J-4";
    }
    for (const lamp of this.lamps) lamp.classList.toggle("on", on[lamp.dataset.gear ?? ""] ?? false);
  }
}
