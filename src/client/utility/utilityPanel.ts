import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import type { NetworkStats } from "../../shared/rules/network";
import { UTILITY } from "../../shared/utility/catalog";
import { C } from "../holo/HoloUI";
import { ORE_COLORS } from "../holo/map/mapLayers";
import { label } from "../holo/pages/chrome";
import type { HoloContext } from "../holo/pages/context";
import { powerBlock } from "../holo/pages/machine/common";
import { radarCounts } from "./utilityFaces";

/** The item whose short name is a deposit kind's name. */
const ORE_ITEM: Record<string, ItemId> = {
  ferrite: "ferrite_ore",
  coal: "coal",
  copper: "copper_ore",
  titanium: "titanium_ore",
  uranium: "uranium_ore",
};

/** Floodlight and radar tower, left column: what they do, their draw and (radar) range and finds; then the network. */
export function utilityPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const kw = MACHINES[m.type].drawKW;
  if (m.type === "floodlight") {
    label(ui, t("fieldUi.ufLighting"), 36, 240);
    ui.wrap(t("fieldUi.ufFlood"), 36, 270, 596, 24, { size: 16, color: C.dim });
    const [text, color] = m.working
      ? [t("fieldUi.ufLit"), C.ok]
      : m.standby
        ? [t("fieldUi.ufOff"), C.amber]
        : [t("fieldUi.dsNoPower"), C.bad];
    ui.text(text, 36, 400, { size: 26, bold: true, color });
    ui.text(t("fieldUi.ufDraw", { kw }), 632, 400, { size: 18, align: "right", color: C.dim });
    powerBlock(c, m, net, 552);
    return;
  }
  label(ui, t("fieldUi.ufRadarHead", { r: UTILITY.RADAR_RADIUS, kw }), 36, 240);
  ui.wrap(t("fieldUi.ufRadar"), 36, 270, 596, 24, { size: 16, color: C.dim });
  const n = radarCounts(m);
  if (!m.working) {
    ui.text(m.standby ? t("fieldUi.ufPaused") : t("fieldUi.ufNoPower"), 36, 370, {
      ...{ size: 18, color: C.amber },
    });
  } else {
    ui.text(t("fieldUi.ufFound", { d: n.deposits, c: n.cores }), 36, 366, { size: 22, bold: true });
    [...n.byOre].forEach(([ore, count], i) => {
      const x = 36 + (i % 3) * 200;
      const y = 400 + Math.floor(i / 3) * 34;
      ui.fill(x, y - 12, 12, 12, ORE_COLORS[ore as keyof typeof ORE_COLORS] ?? C.dim);
      ui.text(`${ORE_ITEM[ore] ? ITEMS[ORE_ITEM[ore]].short : ore} ×${count}`, x + 20, y, { size: 17 });
    });
  }
  powerBlock(c, m, net, 552);
}
