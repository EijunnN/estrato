import { destinations, dwell, roadLength, storeSize } from "../../shared/freight/config";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { C } from "../holo/HoloUI";
import type { HoloContext } from "../holo/pages/context";
export function dispatchPanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  const cfg = m.freight;
  const dest = c.machineById(cfg?.route ?? -1);
  const r = m.road;
  const target = r ? c.machineById(r.to) : dest;
  const length = target ? roadLength(m, target) : 0;
  const available = destinations(m, c.machines()).length;
  const button = (key: string, name: string, row: number, col: number, on = false, enabled = true) =>
    ui.button(`train:${key}`, name, 36 + col * 304, 273 + row * 48, 292, 40, enabled, on ? C.ok : C.cyan, 14);
  ui.text(`L${m.trainLine}  /  ${m.consist ?? t("industry.atlasNotrain")}`, 36, 249, {
    size: 17,
    color: m.red ? C.amber : C.text,
  });
  button(
    "route",
    `${t("industry.atlasStop")} · ${dest ? `#${dest.id}` : "AUTO"} ›`,
    0,
    0,
    !!dest,
    !!available || !!cfg?.route,
  );
  button("priority", `${t("industry.atlasPriority")} · ${cfg?.priority ? "↑" : "—"}`, 0, 1, !!cfg?.priority);
  button("dwell", `${t("industry.atlasDwell")} · ${dwell(m)} s ›`, 1, 0);
  button("hub", `${t("industry.atlasHub")} · ${storeSize(m)} · ${cfg?.hub ? "−" : "+"} Mk3`, 1, 1, !!cfg?.hub);
  button("twin", t("industry.atlasEngine"), 2, 0, false, !!m.consist);
  button("boxcar", t("industry.atlasWagon"), 2, 1, false, !!m.consist);
  button(
    "road",
    r ? t("industry.atlasRemoveroad") : t("industry.atlasBuildroad"),
    3,
    0,
    !!r,
    !!r || (!!dest && m.trainMode === "load"),
  );
  button("tanker", t("industry.atlasTanker"), 3, 1, false, !!m.consist);
  ui.text(
    r
      ? `${r.tank ? "TITAN L" : "TITAN"} → #${r.to}  ·  ${Math.round(length)} m  ·  ${Math.ceil(((1 - r.progress) * length) / (r.tank ? 10 : 12))} s  ·  Σ ${Math.floor(r.delivered)}${r.tank ? " L" : ""}`
      : `${t("industry.atlasRoadcost")} ×${Math.ceil(length / 4)} · 24–480 m`,
    36,
    488,
    { size: 16, color: C.amber },
  );
  if (r) ui.bar(36, 502, 590, 7, r.progress, C.cyan);
  ui.button("train:fleet", t("industry.fleetOpen"), 36, 528, 596, 44, true, C.cyan, 16);
}
