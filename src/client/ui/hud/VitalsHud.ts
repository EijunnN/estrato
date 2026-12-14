import { getLocale } from "../../../shared/i18n/locale";
import { t } from "../../../shared/i18n/t";
import type { HealthState } from "../../../shared/net/protocol";

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

/**
 * The pulsing toxic vignette and the air alert: red and loud in toxic air or
 * radiation (uranium, a working reactor) without a respirator, a quiet green note while one filters it (health itself
 * is on the suit panel, SuitHud). Only touches the DOM when the state changes.
 */
export class VitalsHud {
  private readonly vignette = $("#toxic-vignette");
  private readonly alert = $("#hazard");
  private readonly flash = $("#revive-flash");
  private last = "";

  set(h: HealthState) {
    const key = `${h.hp}|${h.toxic}|${h.radiation}|${h.filtered}|${getLocale()}`;
    if (key === this.last) return;
    this.last = key;
    const k = h.hp / 100;
    const danger = (h.toxic || !!h.radiation) && !h.filtered;
    this.vignette.classList.toggle("on", danger);
    // The lower the health, the stronger and faster the vignette pulses.
    this.vignette.style.setProperty("--k", (1 - k).toFixed(2));
    this.alert.className = danger ? "danger" : h.filtered ? "safe" : "";
    this.alert.textContent = danger
      ? h.toxic
        ? t("hud.warnToxic")
        : t("hud.warnRadiation")
      : h.filtered
        ? t("hud.safeFilter")
        : "";
  }

  /** The player blacked out and woke up at the spawn. */
  revived() {
    this.flash.classList.remove("on");
    void this.flash.offsetWidth; // restart the animation
    this.flash.classList.add("on");
  }
}
