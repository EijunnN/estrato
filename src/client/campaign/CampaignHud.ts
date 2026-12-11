import { type CampaignState, cargoNeeds, phaseDef, phaseReady } from "../../shared/campaign/phases";
import { ITEMS } from "../../shared/data/items";
import { itemSource } from "../../shared/data/production/itemSource";
import { escapeHtml } from "../ui/hud/HUD";
import { showCard } from "../ui/hud/TechHud";
import { COMPLETE_LINE, cargoPct, objectiveCount, phaseTag } from "./campaignText";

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

  set(s: CampaignState, sandbox: boolean) {
    const key = sandbox ? "" : JSON.stringify([s.phase, s.done, s.cargo, s.completed]);
    if (key === this.last) return;
    this.last = key;
    this.card.hidden = sandbox;
    showCard();
    if (sandbox) return;
    this.phase.textContent = phaseTag(s);
    this.count.textContent = s.completed ? "" : objectiveCount(s);
    this.name.textContent = s.completed ? "Proyecto Estrato" : phaseDef(s).name;
    this.goals.innerHTML = s.completed ? "" : goalRows(s);
    this.cargo.innerHTML = cargoRows(s);
  }
}

/** One row per objective; the first one still open carries its hint. */
function goalRows(s: CampaignState): string {
  let hinted = false;
  return phaseDef(s)
    .objectives.map((o) => {
      const done = s.done.includes(o.id);
      const hint = !done && !hinted ? `<small>${escapeHtml(o.hint)}</small>` : "";
      hinted ||= !done;
      return `<li${done ? ' class="done"' : ""}><span>${escapeHtml(o.name)}</span>${hint}</li>`;
    })
    .join("");
}

function cargoRows(s: CampaignState): string {
  if (s.completed) return `<div class="badge">★ ${COMPLETE_LINE}</div>`;
  if (phaseReady(s)) return `<div class="ready">LISTO PARA LANZAR EN EL NEXO</div>`;
  const rows = cargoNeeds(s).map(([item, need, got]) => {
    const done = got >= need ? ' class="done"' : "";
    const from = got < need ? itemSource(item) : null; // where a missing material is made
    const hint = from ? `<small>${escapeHtml(from)}</small>` : "";
    return `<div${done}><span>${escapeHtml(ITEMS[item].short)}${hint}</span><b>${got}/${need}</b></div>`;
  });
  const share = cargoNeeds(s).reduce((a, [, n, g]) => a + Math.min(n, g), 0);
  const total = cargoNeeds(s).reduce((a, [, n]) => a + n, 0);
  const bar = `<div class="cargo-bar"><i style="transform: scaleX(${total ? share / total : 1})"></i></div>`;
  return `<div class="cargo-head"><span>CARGAMENTO DE FASE · NEXO</span><span>${cargoPct(s)}</span></div>${rows.join("")}${bar}`;
}
