import { type CampaignState, cargoNeeds, phaseDef, phaseReady } from "../../shared/campaign/phases";
import { nextStep } from "../../shared/codex/nextStep";
import { ITEMS } from "../../shared/data/items";
import { itemSource } from "../../shared/data/production/itemSource";
import { getLocale } from "../../shared/i18n/locale";
import { t } from "../../shared/i18n/t";
import { contract } from "../../shared/industry/contracts";
import type { FirstJob } from "../../shared/net/campaignMsgs";
import type { Session } from "../session/Session";
import { escapeHtml } from "../ui/hud/HUD";
import { showCard } from "../ui/hud/TechHud";
import { cargoPct, guidance, objectiveCount, phaseTag } from "./campaignText";
import { assigned, projection } from "./signal/projection";

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

/**
 * The campaign part of the objective card (top right): the phase in play, its objectives with live checks (the hint
 * of the next one), the phase cargo or "ready to launch", and the badge once the colony is operational. Hidden in
 * sandbox rooms. Only touches the DOM when the state changes.
 */
export class CampaignHud {
  private readonly card = $("#campaign-card");
  private readonly phase = $("#campaign-phase");
  private readonly count = $("#campaign-count");
  private readonly name = $("#campaign-name");
  private readonly goals = $("#campaign-goals");
  private readonly cargo = $("#campaign-cargo");
  private last = "";

  set(room: Session, jobs: FirstJob[] = []) {
    const { campaign: s, tech, gear, inventory } = room;
    const sandbox = tech.sandbox;
    const stage = guidance(s, room.industry?.step);
    const hint =
      stage ??
      (sandbox || s.completed
        ? ""
        : nextStep({
            campaign: s,
            tech,
            gear,
            inventory,
            player: room.player.pos,
            machines: [...room.machines.footprints()],
            structures: room.structures.all.values(),
            cables: room.machines.cableStates(),
            pipes: [...room.pipes.laid.values()].map((p) => p.state),
            train: room.railway.trains.hasRoute(),
          }));
    const r = room.industry;
    const industry =
      r && (s.phase >= 3 || r.active)
        ? `[I] ${s.industryPending && r ? t(contract(r.step, r.classic).name) : t("industry.title")}${r.active ? ` · ${r.streak}/${contract(r.step, r.classic).minutes} min` : ""}`
        : "";
    const key = sandbox
      ? ""
      : JSON.stringify([s.phase, s.done, s.industryPending, s.cargo, s.completed, hint, industry, jobs, getLocale()]);
    if (key === this.last) return;
    this.last = key;
    this.card.hidden = sandbox;
    showCard();
    if (sandbox) return;
    this.phase.textContent = phaseTag(s);
    this.count.textContent = s.completed ? "" : `${objectiveCount(s)} · [P]`;
    this.name.textContent = phaseDef(s).name;
    this.goals.innerHTML = s.completed ? "" : goalRows(s, hint);
    this.cargo.innerHTML =
      cargoRows(s, jobs, room.self.id) + (industry ? `<div class="industry-hint">${industry}</div>` : "");
  }
}

/** One row per objective; the first one still open carries its hint. */
function goalRows(s: CampaignState, step: string): string {
  let hinted = false;
  const rows = phaseDef(s)
    .objectives.filter((o) => !s.done.includes(o.id))
    .slice(0, 1)
    .map((o) => {
      const done = s.done.includes(o.id);
      const hint = !done && !hinted ? `<small>${escapeHtml(step)}</small>` : "";
      hinted ||= !done;
      return `<li${done ? ' class="done"' : ""}><span>${escapeHtml(o.name)}</span>${hint}</li>`;
    })
    .join("");
  return hinted ? rows : `${rows}<li><small>${escapeHtml(step)}</small></li>`;
}

function cargoRows(s: CampaignState, jobs: FirstJob[], self: number): string {
  if (s.completed) return `<div class="ready">${escapeHtml(guidance(s) ?? "")}</div>`;
  if (phaseReady(s)) return `<div class="ready">${t("hud.readyLaunch")}</div>`;
  const rows = cargoNeeds(s)
    .filter(([, n, g]) => g < n)
    .slice(0, s.phase === 1 ? 2 : 1)
    .map(([item, need, got]) => {
      const done = got >= need ? ' class="done"' : "";
      const from = got < need ? itemSource(item) : null; // where a missing material is made
      const hint = from ? `<small>${escapeHtml(from)}</small>` : "";
      return `<div${done}><span>${escapeHtml(ITEMS[item].short)}${s.phase === 1 ? assigned(jobs, item, self) : hint}</span><b>${got}/${need}</b></div>`;
    });
  const share = cargoNeeds(s).reduce((a, [, n, g]) => a + Math.min(n, g), 0);
  const total = cargoNeeds(s).reduce((a, [, n]) => a + n, 0);
  const bar = `<div class="cargo-bar"><i style="transform: scaleX(${total ? share / total : 1})"></i></div>`;
  return `${s.phase === 1 ? projection(s) : ""}<div class="cargo-head"><span>${t("hud.cargoHead")}</span><span>${cargoPct(s)}</span></div>${rows.join("")}${bar}`;
}
