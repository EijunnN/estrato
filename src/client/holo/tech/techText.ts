import { ITEMS } from "../../../shared/data/items";
import { TECH_BY_ID, TECHS, type TechId, type TechState, techFraction, techNeeds } from "../../../shared/data/tech";
import type { ScreenFace } from "../../machines/machineStatus";

/** How the client words the room's research: percentages, missing materials, the nexus display. */

export const pct = (share: number) => `${Math.floor(share * 100)} %`;

/** Materials of a technology not yet delivered: [short name, "18/30"] (all of them when `all`). */
export function needRows(s: TechState, id: TechId, all = false): Array<[string, string]> {
  return techNeeds(s, id)
    .filter(([, need, got]) => all || got < need)
    .map(([item, need, got]) => [ITEMS[item].short, `${got}/${need}`]);
}

/** "Logística básica · Lingote 18/30" (the HUD card's one-liner), or null with nothing to research. */
export function objectiveLine(s: TechState): string | null {
  if (!s.active || s.sandbox) return null;
  const rows = needRows(s, s.active).map(([name, n]) => `${name} ${n}`);
  return [TECH_BY_ID[s.active].name, ...rows].join(" · ");
}

/** "3 / 6 tecnologías". */
export const doneLine = (s: TechState) =>
  `${s.sandbox ? TECHS.length : s.unlocked.length} / ${TECHS.length} tecnologías`;

/** What a research nexus's built-in display shows: the active research, its share delivered and what it lacks. */
export function nexusFace(s: TechState): ScreenFace {
  const face = (tone: ScreenFace["tone"], status: string, big: string, note: string): ScreenFace => ({
    ...{ tone, status, big, note },
    ...{ side: "", bar: tone === "ok" ? 1 : 0, rows: [] },
  });
  if (s.sandbox) return face("ok", "MODO LIBRE", "Todo desbloqueado", "Sala sandbox");
  if (!s.active)
    return s.unlocked.length >= TECHS.length
      ? face("ok", "ÁRBOL COMPLETO", "Enlace activo", doneLine(s))
      : face("warn", "SIN INVESTIGACIÓN", "Elige una · K", doneLine(s));
  const share = techFraction(s, s.active);
  return {
    tone: "ok",
    status: "INVESTIGANDO",
    big: TECH_BY_ID[s.active].name,
    side: pct(share),
    bar: share,
    note: "",
    rows: needRows(s, s.active).slice(0, 4),
  };
}
