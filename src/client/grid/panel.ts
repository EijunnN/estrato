import { MACHINES } from "../../shared/data/machines";
import { gridType } from "../../shared/grid/catalog";
import { geothermalKW, priority } from "../../shared/grid/electric";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { C } from "../holo/HoloUI";
import type { HoloContext } from "../holo/pages/context";
import type { ScreenFace } from "../machines/machineStatus";
export const electrical = (m: MachineState) => gridType(m.type) && m.type !== "battery_bank";
const power = (kw: number) => (kw >= 1000 ? `${(kw / 1000).toFixed(2)} MW` : `${Math.round(kw)} kW`);
export function gridFace(m: MachineState): ScreenFace {
  const meter = m.meter;
  const kw = meter?.kw ?? 0,
    request = meter?.requested ?? 0;
  return {
    tone: !kw ? "off" : request > kw ? "warn" : "ok",
    status: t("industry.gridName"),
    big: power(request),
    side: power(kw),
    bar: Math.min(1, request / Math.max(1, kw)),
    note: t("industry.gridAuto"),
    rows: [
      [t("industry.gridCapacity"), power(kw)],
      [t("industry.gridCuts"), `${meter?.cut ?? 0} / ${meter?.branches ?? 0}`],
    ],
  };
}
export function gridPanel(c: HoloContext, m: MachineState) {
  const { ui } = c;
  const { members, stats } = c.networkOf(m.id);
  const switches = members.filter((b) => b.type === "breaker").sort((a, b) => a.id - b.id);
  const line = (y: number, key: string, value: string, color: string = C.text) => {
    ui.text(key, 36, y, { size: 16, color: C.dim });
    ui.text(value, 630, y, { size: 17, color, align: "right", bold: true });
  };
  const n = { ...stats, capacityKW: m.meter?.kw ?? stats.capacityKW, demandKW: m.meter?.requested ?? stats.demandKW };
  const warning = n.capacityKW < n.demandKW;
  line(248, t("industry.gridDemand"), `${power(n.demandKW)} / ${power(n.capacityKW)}`, warning ? C.amber : C.ok);
  ui.bar(36, 263, 594, 7, Math.min(1, n.demandKW / Math.max(1, n.capacityKW)), warning ? C.amber : C.cyan);
  line(301, t("industry.gridStorage"), `${Math.floor(n.storedMJ)} / ${n.storeMJ} MJ`);
  if (m.type === "geothermal")
    line(
      341,
      t("industry.gridOutput"),
      `${power(m.load * MACHINES.geothermal.outputKW)} / ${power(geothermalKW(m.x, m.z))}`,
    );
  else if (m.type === "breaker") {
    line(
      346,
      t("industry.gridAuto"),
      m.shed ? t("industry.gridCut") : `P${priority(m.gridPriority)}`,
      m.shed ? C.bad : C.ok,
    );
    labels.forEach((key, i) => {
      ui.button(
        `grid:${m.id}:${i + 1}`,
        `P${i + 1} · ${t(`industry.${key}`)}`,
        36,
        365 + i * 42,
        594,
        35,
        true,
        priority(m.gridPriority) === i + 1 ? C.ok : C.dim,
        15,
      );
    });
    ui.text(t("industry.gridHint"), 36, 607, { size: 16, color: C.amber });
    return;
  } else {
    const combined = members
      .filter((v) => v.type === "combined")
      .reduce((kw, v) => kw + v.load * MACHINES.combined.outputKW, 0);
    line(338, t("industry.gridCombined"), power(combined));
  }
  line(372, t("industry.gridCuts"), `${switches.filter((b) => b.shed).length} / ${switches.length}`);
  if (!switches.length) {
    ui.wrap(t("industry.gridEmpty"), 36, 420, 590, 22, { size: 17, color: C.dim });
    return;
  }
  const page = Math.min(c.sel.gridPage ?? 0, Math.floor((switches.length - 1) / 5));
  switches.slice(page * 5, page * 5 + 5).forEach((b, i) => {
    const y = 390 + i * 39;
    const rank = priority(b.gridPriority);
    ui.text(`#${b.id} · P${rank} · ${b.shed ? t("industry.gridCut") : t("industry.gridAuto")}`, 36, y + 23, {
      size: 14,
      color: b.shed ? C.bad : C.ok,
      maxW: 262,
    });
    if (m.type !== "control_room") {
      ui.text(t(`industry.${labels[rank - 1] ?? "gridP3"}`), 630, y + 23, {
        size: 16,
        bold: true,
        align: "right",
        color: C.cyan,
      });
      return;
    }
    ui.fill(303 + (rank - 1) * 66, y, 59, 32, "rgba(50,220,150,0.42)");
    for (let p = 1; p <= 5; p++)
      ui.button(`grid:${b.id}:${p}`, `P${p}`, 303 + (p - 1) * 66, y, 59, 32, true, p === rank ? C.ok : C.dim, 14);
  });
  if (switches.length > 5) {
    ui.button(`grid:page:${page - 1}`, "‹", 36, 591, 72, 33, page > 0);
    ui.button(`grid:page:${page + 1}`, "›", 118, 591, 72, 33, (page + 1) * 5 < switches.length);
  }
}
const labels = ["gridP1", "gridP2", "gridP3", "gridP4", "gridP5"] as const;
export function gridClick(id: string, m: number, c: HoloContext) {
  const [, target, value] = id.split(":");
  if (target === "page" || target === "links") {
    c.sel[target === "page" ? "gridPage" : "wirePage"] = Number(value);
    return null;
  }
  return { t: "machine" as const, id: m, op: "gridPriority" as const, port: Number(target), count: Number(value) };
}
