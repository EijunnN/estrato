import {
  type CampaignState,
  cargoFraction,
  colonyBadge,
  LAST_PHASE,
  phaseDef,
  phaseReady,
} from "../../shared/campaign/phases";
import { t } from "../../shared/i18n/t";

/** How the client words the campaign (HUD card, nexus panel, nexus display), and the room's campaign as last heard. */

/** The campaign as the server last sent it (the nexus display reads it; CampaignClient keeps it current). */
export const campaignNow: { state: CampaignState | null } = { state: null };

/** "FASE 2 / 4". */
export const phaseTag = (s: CampaignState) =>
  s.completed
    ? t("hud.campaignDone")
    : s.phase >= 5
      ? t("hud.phaseExpansion", { n: s.phase })
      : t("hud.phaseOf", { n: s.phase, last: LAST_PHASE });

/** "2 / 3 objetivos". */
export function objectiveCount(s: CampaignState): string {
  const all = phaseDef(s).objectives;
  return t("hud.objectiveCount", { done: all.filter((o) => s.done.includes(o.id)).length, total: all.length });
}

export const cargoPct = (s: CampaignState) => `${Math.floor(cargoFraction(s) * 100)} %`;

/** The phase in play, ready to launch (0: none, or the campaign is over). */
export const readyPhase = (s: CampaignState | null) => (s && phaseReady(s) ? s.phase : 0);

export const completeLine = () => colonyBadge();
