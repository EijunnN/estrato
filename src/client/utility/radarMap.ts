import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { UTILITY } from "../../shared/utility/catalog";
import { workingRadars } from "../../shared/utility/radar";
import type { MapSource } from "../holo/map/MapSource";
import type { MapView, Point } from "../holo/map/mapView";
import { radarScan } from "./radarScan";

type G = CanvasRenderingContext2D;
const _a: Point = { x: 0, y: 0 };
/** The sweep: one turn every SWEEP seconds, with a fading tail this wide (rad). */
const SWEEP = 4.5;
const TAIL = 0.9;

/**
 * Working radar towers on the tactical map: each one's 240 m coverage as a faint ring with a turning sweep, and what
 * they reveal: their deposits join the discovered ones (they stay on the map) and the Stratic Cores still out there
 * show as violet crystals while a radar covers them.
 */
export function drawRadar(g: G, v: MapView, map: MapSource, byId: Map<number, MachineState>, time: number) {
  const radars = workingRadars(byId.values());
  if (!radars.length) return;
  const seen = radarScan.of(radars);
  map.discovery.reveal(seen.deposits.map((d) => d.id));
  const R = UTILITY.RADAR_RADIUS * v.scale;
  const turn = ((time / SWEEP) % 1) * Math.PI * 2;
  for (const r of radars) {
    const p = v.toScreen(r.x, r.z, _a);
    g.beginPath();
    g.arc(p.x, p.y, R, 0, Math.PI * 2);
    g.fillStyle = "rgba(95,228,255,0.07)";
    g.fill();
    // A dark halo under a bright dashed ring, so it reads over any biome colour.
    g.strokeStyle = "rgba(2,12,20,0.6)";
    g.lineWidth = 4;
    g.stroke();
    g.setLineDash([10, 6]);
    g.strokeStyle = "rgba(120,236,255,0.95)";
    g.lineWidth = 2;
    g.stroke();
    g.setLineDash([]);
    g.font = "bold 11px Rajdhani, sans-serif";
    g.textAlign = "center";
    g.lineWidth = 3;
    g.strokeStyle = "rgba(2,12,20,0.8)";
    g.strokeText("RADAR · 240 m", p.x, p.y - R - 6);
    g.fillStyle = "#8af0ff";
    g.fillText("RADAR · 240 m", p.x, p.y - R - 6);
    g.lineWidth = 1.2;
    for (let k = 0; k < 6; k++) {
      // The sweep's tail: thin wedges, fading behind the beam.
      const a0 = turn - TAIL * ((k + 1) / 6);
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.arc(p.x, p.y, R, a0, a0 + TAIL / 6);
      g.closePath();
      g.fillStyle = `rgba(95,228,255,${0.11 * (1 - k / 6)})`;
      g.fill();
    }
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.lineTo(p.x + Math.cos(turn) * R, p.y + Math.sin(turn) * R);
    g.strokeStyle = "rgba(160,240,255,0.7)";
    g.stroke();
  }
  for (const a of seen.anomalies ?? []) {
    const p = v.toScreen(a.x, a.z, _a);
    g.beginPath();
    g.arc(p.x, p.y, Math.max(5, a.radius * v.scale), 0, Math.PI * 2);
    g.fillStyle = "rgba(179,155,255,0.16)";
    g.fill();
    g.setLineDash([4, 4]);
    g.strokeStyle = "#b39bff";
    g.lineWidth = 1.5;
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = "#d9ccff";
    g.fillText(t("hud.tagAnomaly"), p.x, p.y - Math.max(5, a.radius * v.scale) - 5);
  }
  for (const c of seen.cores) {
    const p = v.toScreen(c.x, c.z, _a);
    const s = 6 + Math.sin(time * 3 + c.id) * 1.2;
    g.beginPath();
    g.moveTo(p.x, p.y - s * 1.3);
    g.lineTo(p.x + s * 0.7, p.y);
    g.lineTo(p.x, p.y + s * 1.3);
    g.lineTo(p.x - s * 0.7, p.y);
    g.closePath();
    g.fillStyle = "#c08cff";
    g.strokeStyle = "rgba(240,225,255,0.9)";
    g.lineWidth = 1.5;
    g.fill();
    g.stroke();
  }
}
