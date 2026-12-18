import { ITEMS, type ItemId } from "../../../shared/data/items";
import { MACHINES } from "../../../shared/data/machines";
import { isPump, type Pump, pumpStats, sources } from "../../../shared/engineering/power";
import { t } from "../../../shared/i18n/t";
import { C, type HoloUI } from "../HoloUI";

export function engineeringLink(ui: HoloUI, item: ItemId) {
  const water = isPump(item);
  if (!water && !sources.some((m) => m.item === item)) return;
  ui.button(
    water ? "installation" : `electricity:${item}`,
    water ? t("engineering.installation") : t("engineering.compare"),
    808,
    388,
    266,
    32,
    true,
    C.cyan,
    14,
  );
}
export function pumpCard(ui: HoloUI, id: Pump) {
  const { flow, draw, count, pipe } = pumpStats(id);
  ui.fill(36, 490, 740, 164, "#061e2b");
  ui.text(t("engineering.waterPath"), 54, 513, { size: 17, bold: true, color: C.cyan });
  ui.text(`−${draw} kW   /   ${flow} L/min`, 754, 513, {
    size: 17,
    bold: true,
    color: C.amber,
    align: "right",
  });
  const rate = MACHINES.turbine.rate * 60;
  ui.text(t("engineering.pumpFlow", { count, rate }), 54, 544, { size: 16, maxW: 700 });
  ui.text(`${t("engineering.pumpUse")} ${ITEMS[pipe].name}.`, 54, 572, { size: 15, maxW: 700 });
  ui.button("installation", t("engineering.installation"), 54, 598, 346, 40, true, C.cyan, 15);
  ui.button(`codex:${pipe}`, ITEMS[pipe].name, 414, 598, 152, 40, true, C.cyan, 14);
  ui.button("codex:turbine", ITEMS.turbine.name, 580, 598, 174, 40, true, C.ok, 14);
}
