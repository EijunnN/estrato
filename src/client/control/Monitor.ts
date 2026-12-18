import { shortage } from "../../shared/control/status";
import { MACHINES } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import type { HoloUI } from "../holo/HoloUI";
import { colonyStats } from "../holo/map/colony/colonyStats";
import type { MapFeeds } from "../holo/map/MapSource";
export type Alert = { m: MachineState; why: string; grid?: { capacityKW: number; demandKW: number } };
export function alertText(a: Alert, x: number, z: number) {
  const dx = a.m.x - x,
    dz = a.m.z - z;
  const dir = ["N", "NE", "E", "SE", "S", t("hud.pointSW"), t("hud.pointW"), t("hud.pointNW")][
    (Math.round((Math.atan2(dx, -dz) * 4) / Math.PI) + 8) % 8
  ];
  return `${a.why} · ${MACHINES[a.m.type].name} · ${Math.round(Math.hypot(dx, dz))} m ${dir}`;
}
export class Monitor {
  stats?: ReturnType<typeof colonyStats>;
  history: { capacityKW: number; demandKW: number }[] = [];
  alerts: Alert[] = [];
  private next = 0;
  private elapsed = 0;
  update(dt: number, f: Pick<MapFeeds, "machines" | "cables">, x: number, z: number) {
    this.elapsed += dt;
    this.next -= dt;
    if (this.next > 0) return;
    this.next += 1;
    const ms = [...f.machines()];
    this.alerts = [];
    const distance = (m: MachineState) => Math.hypot(m.x - x, m.z - z);
    const stats = colonyStats(ms, f.cables(), (members, grid) => {
      const m = members.reduce((a, b) => (distance(a) < distance(b) ? a : b));
      this.alerts.push({ m, grid, why: t("hudMore.overload") });
    });
    this.stats = stats;
    for (const m of ms) {
      const why = shortage(m);
      if (why) this.alerts.push({ m, why });
    }
    this.alerts.sort((a, b) => distance(a.m) - distance(b.m));
    if (this.elapsed >= 2 || !this.history.length) {
      this.elapsed %= 2;
      this.history.push({ capacityKW: stats.capacityKW, demandKW: stats.demandKW });
      if (this.history.length > 151) this.history.shift();
    }
  }
  chart(ui: HoloUI, x: number, y: number, w: number) {
    const data = this.history,
      g = ui.ctx;
    const peak = Math.max(1, ...data.flatMap((a) => [a.capacityKW, a.demandKW]));
    const cyan = "#49e6f4",
      gold = "#ffc66c";
    ui.text(t("hudMore.capacity"), x, y, { size: 13, color: cyan, bold: true });
    ui.text(t("hudMore.demand"), x + 96, y, { size: 13, color: gold, bold: true });
    ui.text(`${Math.max(0, data.length - 1) * 2} s`, x + w, y, { size: 13, align: "right" });
    ui.fill(x, y + 14, w, 88, "#03131fcc");
    for (let i = 0; i < 4; i++) ui.fill(x, y + 20 + i * 25, w, 1, "#315662");
    g.save();
    for (const k of ["capacityKW", "demandKW"] as const) {
      g.strokeStyle = k === "capacityKW" ? cyan : gold;
      g.lineWidth = 2.6;
      g.beginPath();
      data.forEach((a, i) => {
        g.lineTo(x + (i * w) / Math.max(1, data.length - 1), y + 95 - (75 * a[k]) / peak);
      });
      g.stroke();
    }
    g.restore();
  }
}
