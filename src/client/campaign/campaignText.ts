import {
  type CampaignState,
  COLONY_BADGE,
  cargoFraction,
  LAST_PHASE,
  phaseDef,
  phaseReady,
} from "../../shared/campaign/phases";

/** How the client words the campaign (HUD card, nexus panel, nexus display), and the room's campaign as last heard. */

/** The campaign as the server last sent it (the nexus display reads it; CampaignClient keeps it current). */
export const campaignNow: { state: CampaignState | null } = { state: null };

/** "FASE 2 / 4". */
export const phaseTag = (s: CampaignState) =>
  s.completed ? "CAMPAÑA COMPLETADA" : s.phase >= 5 ? `FASE ${s.phase} · EXPANSIÓN` : `FASE ${s.phase} / ${LAST_PHASE}`;

/** "2 / 3 objetivos". */
export function objectiveCount(s: CampaignState): string {
  const all = phaseDef(s).objectives;
  return `${all.filter((o) => s.done.includes(o.id)).length} / ${all.length} objetivos`;
}

export const cargoPct = (s: CampaignState) => `${Math.floor(cargoFraction(s) * 100)} %`;

/** The phase in play, ready to launch (0: none, or the campaign is over). */
export const readyPhase = (s: CampaignState | null) => (s && phaseReady(s) ? s.phase : 0);

export const COMPLETE_LINE = COLONY_BADGE;
