import { type CampaignState, cargoFraction } from "../../../shared/campaign/phases";
import { t } from "../../../shared/i18n/t";
import type { FirstJob } from "../../../shared/net/campaignMsgs";
import { C } from "../../holo/HoloUI";
import type { HoloContext } from "../../holo/pages/context";
import { escapeHtml } from "../../ui/hud/HUD";

function dockCount(s: CampaignState) {
  const share = cargoFraction(s);
  return share === 0 ? 0 : 1 + Math.floor(share * 7);
}
export function projection(s: CampaignState) {
  const filled = dockCount(s);
  const arms = Array.from(
    { length: 8 },
    (_, i) =>
      `<rect x="${i % 2 ? 54 + 10 * (i >> 1) : 36 - 10 * (i >> 1)}" y="12" width="8" height="10" rx="1" opacity="${i < filled ? 1 : 0.19}"/>`,
  ).join("");
  return `<section class="first-link"><svg viewBox="0 0 98 34" width="80" height="30" fill="currentColor" aria-hidden="true"><ellipse cx="49" cy="17" rx="43" ry="12" transform="rotate(-10 49 17)" stroke="currentColor" opacity=".35" fill="none"/><path d="M47 2h4v6l3 4v10l-3 4v6h-4v-6l-3-4V12l3-4z"/>${arms}</svg><strong>${t("hud.dock")}<small>${t("hud.swapJob")}</small></strong></section>`;
}
export function assigned(jobs: FirstJob[], item: string, self: number) {
  const job = jobs.find((j) => j.item === item);
  return `<em>${job ? (job.id === self ? t("hud.you") : escapeHtml(job.name)) : t("hud.jobFree")}</em>`;
}
export function docks({ ui, campaign, time }: HoloContext, x: number, y: number) {
  const count = dockCount(campaign);
  ui.fill(x - 5, y - 14, 10, 28, C.cyan);
  for (let i = 0; i < 8; i++) {
    const offset = (i % 2 ? 1 : -1) * (12 + 12 * (i >> 1));
    ui.fill(x + offset - 5, y - 6, 10, 12, i < count ? C.ok : C.dim);
  }
  ui.fill(x - 1, y - 16 + Math.sin(time * 3) * 2, 2, 3, C.amber);
}
