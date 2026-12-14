import { ITEMS } from "../../../../shared/data/items";
import { t } from "../../../../shared/i18n/t";
import { C } from "../../HoloUI";
import { label } from "../../pages/chrome";
import type { HoloContext } from "../../pages/context";
import { colonyStats, power } from "./colonyStats";

/** COLONIA: the room's power over all its networks and its top production per minute, live. */
export function drawColonyPanel(c: HoloContext, x: number, right: number, top: number) {
  const { ui, map } = c;
  const s = map.monitor.stats ?? colonyStats(map.feeds.machines(), map.feeds.cables());
  const w = right - x;
  label(ui, t("holoMap.power"), x, top);
  ui.text(power(s.capacityKW), x, top + 38, { size: 30, bold: true });
  ui.text(t("holoMap.capacity"), right, top + 38, { size: 14, color: C.dim, align: "right" });
  const load = s.capacityKW > 0 ? s.demandKW / s.capacityKW : s.demandKW > 0 ? 1 : 0;
  const tone = load > 1 ? C.bad : load > 0.85 ? C.amber : C.ok;
  ui.text(t("holoMap.demand", { p: power(s.demandKW) }), x, top + 70, { size: 16, bold: true, color: tone });
  ui.text(`${Math.round(load * 100)} %`, right, top + 70, { size: 16, bold: true, color: tone, align: "right" });
  ui.bar(x, top + 82, w, 8, load, tone);
  const mj = t("holoMap.batteries", { a: s.storedMJ.toFixed(1), b: s.storeMJ.toFixed(0) });
  ui.text(s.storeMJ > 0 ? mj : t("holoMap.noBatteries"), x, top + 112, {
    size: 15,
    color: s.storeMJ > 0 ? C.text : C.dim,
  });
  if (s.storeMJ > 0) ui.bar(x, top + 122, w, 6, s.storedMJ / s.storeMJ, C.amber);
  const trouble = s.overloaded + s.unpowered;
  ui.text(t("holoMap.nets", { n: s.networks }), x, top + 150, { size: 15, bold: true });
  const warn = [
    s.overloaded ? t("holoMap.overloaded", { n: s.overloaded }) : "",
    s.unpowered ? t("holoMap.unpowered", { n: s.unpowered }) : "",
  ];
  ui.text(trouble ? warn.filter(Boolean).join(" · ") : t("holoMap.allFine"), right, top + 150, {
    ...{ size: 14, bold: !!trouble, align: "right" as const },
    color: trouble ? C.bad : C.ok,
  });

  const crown = s.receivers ? 24 : 0;
  if (crown) {
    ui.text(t("holoMap.corona", { p: power(s.beamKW) }), x, top + 174, { size: 15, bold: true, color: C.amber });
    const n = t("holoMap.receivers", { n: s.receivers });
    ui.text(n, right, top + 174, { size: 14, color: C.dim, align: "right" });
  }
  map.monitor.chart(ui, x, top + 180 + crown, w);
  const productionY = top + 308 + crown;
  label(ui, t("holoMap.production"), x, productionY);
  if (!s.production.length) ui.text(t("holoMap.nothingMade"), x, productionY + 28, { size: 15, color: C.dim });
  const most = s.production[0]?.[1] ?? 1;
  s.production.forEach(([item, perMin], i) => {
    const y = productionY + 17 + i * 22;
    ui.itemIcon(item, x, y, 18);
    ui.text(ITEMS[item].short, x + 25, y + 9, { size: 14, bold: true, maxW: w - 82 });
    ui.text(perMin >= 10 ? perMin.toFixed(0) : perMin.toFixed(1), right, y + 9, {
      size: 16,
      bold: true,
      align: "right",
    });
    ui.bar(x + 25, y + 18, w - 25, 2, perMin / most, ITEMS[item].color);
  });
}
