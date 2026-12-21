import { LAST_EXPANSION } from "../../shared/campaign/expansions";
import { type CampaignState, cargoFraction, colonyBadge, phaseDef, phaseReady } from "../../shared/campaign/phases";
import { t } from "../../shared/i18n/t";
import { PETRO_STEP } from "../../shared/industry/contracts";

/** How the client words the campaign (HUD card, nexus panel, nexus display), and the room's campaign as last heard. */

/** The campaign as the server last sent it (the nexus display reads it; CampaignClient keeps it current). */
export const campaignNow: { state: CampaignState | null } = { state: null };

export const phaseTag = (s: CampaignState) =>
  s.completed
    ? s.phase === LAST_EXPANSION
      ? t("hud.campaignDone")
      : t("operator.sealed", { n: s.phase })
    : t("hud.phaseOf", { n: s.phase, last: LAST_EXPANSION });
export function guidance(s: CampaignState, step?: number) {
  if (s.completed) {
    const n = s.phase + 1;
    return n <= LAST_EXPANSION
      ? t("operator.nextChapter", { n, name: phaseDef({ phase: n }).name })
      : t("operator.after");
  }
  if (s.phase === 2 && s.done.includes("compound") && !s.done.includes("steam")) return t("operator.powerStep");
  if (s.phase !== 4 || phaseReady(s)) return;
  if (!s.done.includes("fission")) return t("operator.nuclearStep");
  if (!s.done.includes("integrated") || (step !== undefined && step < PETRO_STEP)) return t("operator.routeStep");
  if (step === PETRO_STEP) return t("operator.oilStep");
  return t("operator.launchStep");
}

/** "2 / 3 objetivos". */
export function objectiveCount(s: CampaignState): string {
  const all = phaseDef(s).objectives;
  return t("hud.objectiveCount", { done: all.filter((o) => s.done.includes(o.id)).length, total: all.length });
}

export const cargoPct = (s: CampaignState) => `${Math.floor(cargoFraction(s) * 100)} %`;

/** The phase in play, ready to launch (0: none, or the campaign is over). */
export const readyPhase = (s: CampaignState | null) => (s && phaseReady(s) ? s.phase : 0);

export const completeLine = () => colonyBadge();
