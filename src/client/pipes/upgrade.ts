import { type Grade, limit } from "../../shared/hydraulics/lines";
import { getLocale } from "../../shared/i18n/locale";
import type { PipeState } from "../../shared/net/protocol";
export function upgradeLabel(p: PipeState, g: Grade) {
  return (
    (getLocale() === "es" ? "Mejorar" : "Upgrade") +
    " Mk." +
    (p.grade ?? 1) +
    " → Mk." +
    g +
    " · " +
    limit(g) * 60 +
    " L/min · ×" +
    p.cost
  );
}
