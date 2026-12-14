import type { CapsuleSite } from "../../shared/capsules/sites";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { ROBOTS, towerActive } from "../../shared/robots/robots";
import { UTILITY } from "../../shared/utility/catalog";
import { workingRadars } from "../../shared/utility/radar";
import type { MapView, Point } from "../holo/map/mapView";
import { frontier } from "./frontierState";

type G = CanvasRenderingContext2D;
const _a: Point = { x: 0, y: 0 };

/** What the map needs to know of the capsules: where they all are, and which the player has walked up to. */
export interface CapsuleFeed {
  sites: { list: CapsuleSite[] };
  seen: ReadonlySet<number>;
}

function tag(g: G, text: string, x: number, y: number, color: string) {
  g.font = "bold 11px Rajdhani, sans-serif";
  g.textAlign = "center";
  g.lineWidth = 3;
  g.strokeStyle = "rgba(2,12,20,0.85)";
  g.strokeText(text, x, y);
  g.fillStyle = color;
  g.fillText(text, x, y);
}

/**
 * The v24 layer of the tactical map. `zones`: each roboport's 72 m coverage (amber while it can work, grey if not).
 * `wrecks`: crashed capsules, those a working radar tower covers plus the ones the team has found or worked on: an
 * amber pod while closed (pulsing), green once its black box is open, a dim tick when its recipe is taken.
 */
export function drawFrontier(
  g: G,
  v: MapView,
  feed: CapsuleFeed | undefined,
  byId: Map<number, MachineState>,
  time: number,
  zones: boolean,
  wrecks: boolean,
) {
  for (const m of zones ? byId.values() : []) {
    if (m.type !== "roboport") continue;
    const p = v.toScreen(m.x, m.z, _a);
    const R = ROBOTS.RANGE * v.scale;
    const on = towerActive(m);
    g.beginPath();
    g.arc(p.x, p.y, R, 0, Math.PI * 2);
    g.fillStyle = on ? "rgba(255,179,71,0.07)" : "rgba(150,170,180,0.04)";
    g.fill();
    g.strokeStyle = "rgba(2,12,20,0.6)";
    g.lineWidth = 4;
    g.stroke();
    g.setLineDash([4, 5]);
    g.strokeStyle = on ? "rgba(255,190,90,0.95)" : "rgba(170,185,195,0.7)";
    g.lineWidth = 2;
    g.stroke();
    g.setLineDash([]);
    tag(g, `ROBOTS · ${ROBOTS.RANGE} m`, p.x, p.y + R + 14, on ? "#ffc46a" : "#aab9c3");
  }
  if (!wrecks || !feed) return;
  const radars = workingRadars(byId.values());
  for (const c of feed.sites.list) {
    const s = frontier.capsules.get(c.id);
    const swept = radars.some((r) => Math.hypot(r.x - c.x, r.z - c.z) <= UTILITY.RADAR_RADIUS);
    if (!s && !swept && !feed.seen.has(c.id)) continue;
    const p = v.toScreen(c.x, c.z, _a);
    const color = s?.pick ? "#7f9aa6" : s?.open ? "#5dff8a" : "#ffb347";
    const r = s?.pick ? 5 : 7 + (s?.open ? 0 : Math.sin(time * 4 + c.id) * 1.3);
    g.beginPath();
    g.moveTo(p.x, p.y - r);
    g.lineTo(p.x + r * 0.85, p.y + r * 0.2);
    g.lineTo(p.x + r * 0.5, p.y + r);
    g.lineTo(p.x - r * 0.5, p.y + r);
    g.lineTo(p.x - r * 0.85, p.y + r * 0.2);
    g.closePath();
    g.fillStyle = color;
    g.strokeStyle = "rgba(2,12,20,0.9)";
    g.lineWidth = 2;
    g.stroke();
    g.fill();
    tag(g, s?.pick ? "✓" : s?.open ? t("plantMore.blackBox") : t("plantMore.capsule"), p.x, p.y - r - 5, color);
  }
}
