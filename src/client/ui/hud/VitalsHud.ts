import type { HealthState } from "../../../shared/net/protocol";

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

const WARN = "ATMÓSFERA TÓXICA · EQUIPA UN RESPIRADOR";
const SAFE = "FILTRO ACTIVO · PROTEGIDO";

/**
 * Health bar, the pulsing toxic vignette and the air alert: red and loud in
 * toxic air without a respirator, a quiet green note while one filters it.
 * Only touches the DOM when the state changes.
 */
export class VitalsHud {
  private readonly root = $("#vitals");
  private readonly bar = $("#vitals-bar > i");
  private readonly hpText = $("#vitals-hp");
  private readonly vignette = $("#toxic-vignette");
  private readonly alert = $("#hazard");
  private readonly flash = $("#revive-flash");
  private last = "";

  set(h: HealthState) {
    const key = `${h.hp}|${h.toxic}|${h.filtered}`;
    if (key === this.last) return;
    this.last = key;
    const k = h.hp / 100;
    this.bar.style.transform = `scaleX(${k})`;
    this.hpText.textContent = String(h.hp);
    this.root.classList.toggle("low", h.hp < 35);
    this.root.classList.toggle("hurt", h.hp < 100);
    const danger = h.toxic && !h.filtered;
    this.vignette.classList.toggle("on", danger);
    // The lower the health, the stronger and faster the vignette pulses.
    this.vignette.style.setProperty("--k", (1 - k).toFixed(2));
    this.alert.className = danger ? "danger" : h.filtered ? "safe" : "";
    this.alert.textContent = danger ? WARN : h.filtered ? SAFE : "";
  }

  /** The player blacked out and woke up at the spawn. */
  revived() {
    this.flash.classList.remove("on");
    void this.flash.offsetWidth; // restart the animation
    this.flash.classList.add("on");
  }
}
