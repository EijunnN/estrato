import { type CampaignState, cargoFraction, cargoNeeds } from "../../../shared/campaign/phases";
import { ITEMS } from "../../../shared/data/items";
import { t } from "../../../shared/i18n/t";
import { cargoPct, objectiveCount } from "../campaignText";

export function firstDelivery(before: CampaignState, after: CampaignState) {
  return before.phase === 1 && after.phase === 1 && cargoFraction(before) === 0 && cargoFraction(after) > 0;
}
export function recap(s: CampaignState, blocker?: string) {
  const next = cargoNeeds(s).find(([, need, got]) => got < need);
  const task = next ? t("hud.nextLoad", { item: ITEMS[next[0]].short, n: next[1] - next[2] }) : t("hud.lineDone");
  return t("hud.resumeLink", {
    done: objectiveCount(s),
    pct: cargoPct(s),
    next: blocker ? `${task} · ${blocker}` : task,
  });
}
