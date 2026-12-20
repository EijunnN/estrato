import { storeSize } from "../../shared/freight/config";
import { units } from "../../shared/freight/fleet";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { C } from "../holo/HoloUI";
import type { HoloContext } from "../holo/pages/context";
import { stationStatus, stationStatusText } from "../trains/ui/stationFace";
export function freightStats(machines: Iterable<MachineState>) {
  const stops = [...machines].filter((m) => m.type === "train_station");
  return stops
    .map((m) => {
      const used = Object.values(m.items).reduce((a, b) => a + b, 0);
      const ratio = used / storeSize(m);
      const jam =
        m.trainStatus === "dest_full" ||
        m.trainStatus === "no_route" ||
        m.trainStatus === "no_power" ||
        ratio >= 0.95 ||
        (!!m.road && !m.road.returning && m.road.progress >= 1);
      return { m, used, ratio, jam };
    })
    .sort((a, b) => Number(b.jam) - Number(a.jam) || b.ratio - a.ratio);
}
export function atlasPanel(c: HoloContext, x: number) {
  const rows = freightStats(c.machines()),
    { ui } = c;
  const trains = [...c.map.feeds.trains()];
  const line = (y: number, text: string, color: string = C.text) =>
    ui.text(text, x, y, { size: 15, bold: true, color, maxW: 290 });
  line(159, t("industry.freight"), C.cyan);
  line(
    187,
    `${t("industry.train")}  ${trains.filter((t) => t.moving).length}/${trains.length}   ·   ${t("industry.truck")}  ${rows.filter((r) => r.m.road).length}`,
  );
  line(
    214,
    `Σ ${rows.reduce((n, r) => n + (r.m.road?.tank ? 0 : (r.m.road?.delivered ?? 0)), 0)}   ·   ⚠ ${rows.filter((r) => r.jam).length} / ${rows.length}`,
    C.amber,
  );
  rows.slice(0, 7).forEach(({ m, ratio, jam }, i) => {
    const y = 248 + i * 51;
    const color = jam ? C.bad : m.red ? C.amber : C.ok;
    line(
      y,
      `#${m.id} · L${m.trainLine}   ${m.trainMode === "load" ? "▲" : "▼"}  ${Math.round(100 * ratio)}%   ${m.freight?.service ? units[m.freight.service.kind].name : m.road ? "TITAN" : m.freight?.hub ? "ATLAS" : ""}`,
      color,
    );
    ui.bar(x, y + 9, 290, 5, ratio, color);
    line(y + 29, stationStatusText(stationStatus(m))[1], C.dim);
  });
}
