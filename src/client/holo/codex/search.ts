import { ALL_PHASES } from "../../../shared/campaign/phases";
import { codexOf } from "../../../shared/codex/itemCodex";
import { ITEMS, type ItemId } from "../../../shared/data/items";
import { MACHINES, machineFor } from "../../../shared/data/machines";
import { onLocale } from "../../../shared/i18n/locale";
import { t } from "../../../shared/i18n/t";
import { C } from "../HoloUI";
import { fold, type HoloContext } from "../pages/context";
import type { ScrollList } from "../pages/scroll/scrollList";

let index: ReturnType<typeof buildIndex> | undefined;
onLocale(() => (index = undefined)); // names and texts are indexed in the language they are read in
function buildIndex() {
  return (Object.keys(ITEMS) as ItemId[]).map((item) => {
    const d = ITEMS[item],
      m = machineFor(item),
      entry = codexOf(item);
    const energy = d.fuelMJ || (m && MACHINES[m].outputKW) ? t("holo.cxEnergyWords") : "";
    const products = entry.uses.filter((u) => u.kind === "product").map((u) => u.label);
    return {
      item,
      name: fold(d.name),
      text: fold([d.description, entry.summary, entry.chain, energy, ...products].join(" ")),
    };
  });
}
export function matches(raw: string) {
  const q = fold(raw.trim());
  index ??= buildIndex();
  return index
    .filter((r) => r.name.includes(q) || r.text.includes(q))
    .sort((a, b) => Number(b.name.includes(q)) - Number(a.name.includes(q)))
    .map((r) => r.item);
}
export function searchView({ ui, time }: HoloContext, list: ScrollList, query: string, typing: boolean) {
  const results = matches(query);
  const cursor = typing && time % 1 < 0.5 ? "▏" : "";
  ui.button("lookup", (query || t("holo.cxSearchHint")) + cursor, 220, 108, 600, 50, true, C.cyan, 21);
  ui.button("fluid:water", t("petro.fluidIndex"), 836, 108, 180, 50, true, C.ok, 17);
  ui.text(t("holo.cxResults", { n: results.length }), 1244, 133, { size: 17, color: C.dim, align: "right" });
  const start = list.fit(query, results.length, 8);
  results.slice(start, start + 8).forEach((item, i) => {
    const y = 183 + i * 59;
    const hot = ui.region(`codex:${item}`, 36, y, 1180, 55);
    ui.fill(36, y, 1180, 55, hot ? "#185a68" : "rgba(2,21,32,.48)");
    ui.itemIcon(item, 46, y + 4, 46);
    ui.text(ITEMS[item].name, 110, y + 28, { size: 20, bold: true, maxW: 298 });
    ui.text(codexOf(item).summary, 428, y + 28, { size: 17, color: C.dim, maxW: 736 });
    ui.text("›", 1180, y + 28, { size: 25, color: C.cyan });
  });
  list.draw(ui);
  if (!results.length) ui.text(t("holo.cxNoMatch"), 220, 244, { size: 22 });
}

import { t as op } from "../../../shared/i18n/t";
export function cargoView({ ui, campaign }: HoloContext, n: number) {
  const phase = ALL_PHASES[n - 1]!;
  ui.text(t("holo.cxCargo", { n, name: phase.name }), 220, 133, { size: 26, bold: true });
  ui.text(t("holo.cxDeliver"), 36, 213, {
    size: 20,
  });
  for (const [i, [id, count]] of Object.entries(phase.cargo).entries()) {
    const item = id as ItemId;
    const got =
      n < campaign.phase || (n === campaign.phase && campaign.completed)
        ? count
        : n === campaign.phase
          ? (campaign.cargo[item] ?? 0)
          : 0;
    ui.button(`plan:${item}`, op("operator.plan"), 800, 257 + i * 90, 205, 64, true, C.cyan, 17);
    ui.itemIcon(item, 36, 257 + i * 90, 64);
    ui.button(`codex:${id}`, `${ITEMS[item].name}    ${got} / ${count}`, 120, 257 + i * 90, 660, 64);
  }
}
