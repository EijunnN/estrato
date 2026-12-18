import { contractPhase } from "../../../shared/campaign/expansions";
import { ITEMS } from "../../../shared/data/items";
import { TECH_BY_ID, type TechId, type TechState, techFraction, techNeeds } from "../../../shared/data/tech";
import { getLocale } from "../../../shared/i18n/locale";
import { t } from "../../../shared/i18n/t";
import { escapeHtml } from "./HUD";

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

/** The objective card shows while its campaign part or its research part has something. */
export function showCard() {
  const parts = ["#campaign-card", "#research-card"].map((s) => $(s));
  $("#objective").hidden = parts.every((p) => p.hidden);
}

/**
 * The research part of the objective card (top right) while the room researches something:
 * the technology, each material delivered out of what it needs, and a bar;
 * and the banner that celebrates a technology unlocked. Only touches the DOM
 * when the state changes.
 */
export class TechHud {
  private readonly card = $("#research-card");
  private readonly name = $("#objective-name");
  private readonly rows = $("#objective-rows");
  private readonly bar = $("#objective-bar > i");
  private readonly banner = $("#unlock-banner");
  private last = "";
  private hideIn: ReturnType<typeof setTimeout> | null = null;

  set(s: TechState) {
    const id = s.sandbox ? null : s.active;
    const key = id ? `${id}|${getLocale()}|${JSON.stringify(s.progress[id] ?? {})}` : "";
    if (key === this.last) return;
    this.last = key;
    this.card.hidden = !id;
    showCard();
    if (!id) return;
    this.name.textContent = TECH_BY_ID[id].name;
    this.rows.innerHTML = techNeeds(s, id)
      .map(([item, need, got]) => {
        const done = got >= need ? ' class="done"' : "";
        return `<li${done}><span>${escapeHtml(ITEMS[item].short)}</span><b>${got}/${need}</b></li>`;
      })
      .join("");
    this.bar.style.transform = `scaleX(${techFraction(s, id)})`;
  }

  /** A technology was completed: a banner for a few seconds (the chord plays alongside). */
  unlocked(tech: TechId, by: string | null) {
    const def = TECH_BY_ID[tech];
    const who = contractPhase(tech)
      ? t("hud.contractOrbital")
      : by
        ? t("hud.lastShipment", { by: escapeHtml(by) })
        : t("hud.doneByBelts");
    const opens = def.milestone ?? t("hud.newBlueprints");
    this.banner.innerHTML = `<small>${t("hud.techUnlocked")}</small><b>${escapeHtml(def.name)}</b><span>${escapeHtml(opens)} · ${who}</span>`;
    if (tech === "steam") this.banner.querySelector("span")!.textContent = t("holoGuide.steamTip");
    this.banner.classList.remove("on");
    void this.banner.offsetWidth; // restart the animation
    this.banner.classList.add("on");
    if (this.hideIn) clearTimeout(this.hideIn);
    this.hideIn = setTimeout(() => this.banner.classList.remove("on"), tech === "steam" ? 8000 : 4200);
  }
}
