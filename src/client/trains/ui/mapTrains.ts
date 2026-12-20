import { fraction, sample, units } from "../../../shared/freight/fleet";
import type { MachineState } from "../../../shared/net/protocol";
import type { Vec3 } from "../../../shared/rules/beltCurve";
import type { MapView, Point } from "../../holo/map/mapView";
import type { TrainMark } from "../cars/Trains";
import { lineColor } from "./stationFace";

type G = CanvasRenderingContext2D;
const _a: Point = { x: 0, y: 0 };

/** What the map reads of the railway: the track's lines and the trains. */
export interface RailFeeds {
  rails(): Iterable<Vec3[]>;
  trains(): Iterable<TrainMark>;
}

/**
 * The railway on the map: the track as a dark-edged sand line, each station's line tag (L1–L4 in its color, ▲ loading,
 * ▼ unloading) and every train as a glowing capsule in its line's color where its locomotive is (pulsing while it runs).
 */
export function drawTrains(g: G, v: MapView, feeds: RailFeeds, byId: Map<number, MachineState>, time: number) {
  g.save();
  g.lineCap = g.lineJoin = "round";
  for (const [width, color] of [
    [5, "#1a1712"],
    [2.4, "#d8c28e"],
  ] as const) {
    g.strokeStyle = color;
    g.lineWidth = width;
    for (const line of feeds.rails()) {
      g.beginPath();
      line.forEach((p, i) => {
        v.toScreen(p.x, p.z, _a);
        if (i === 0) g.moveTo(_a.x, _a.y);
        else g.lineTo(_a.x, _a.y);
      });
      g.stroke();
    }
  }
  g.font = '700 12px "Chakra Petch", sans-serif';
  g.textAlign = "left";
  g.textBaseline = "middle";
  for (const m of byId.values()) {
    if (m.red) {
      const p = v.toScreen(m.x, m.z, _a);
      g.fillStyle = "#ff4934";
      g.fillRect(p.x - 3, p.y - 3, 6, 6);
    }
    if (m.type !== "train_station") continue;
    const s = m.freight?.service;
    if (s) {
      g.save();
      g.setLineDash([6, 4]);
      g.strokeStyle = g.fillStyle = s.kind === "dig" ? "#ffc151" : "#6ae7fc";
      g.lineWidth = 2;
      g.beginPath();
      for (const node of s.path) {
        const p = v.toScreen(node.x, node.z, _a);
        g.lineTo(p.x, p.y);
      }
      g.stroke();
      const pos = sample(s.path, s.length * fraction(s)),
        p = v.toScreen(pos.x, pos.z, _a);
      g.fillRect(p.x - 5, p.y - 5, 10, 10);
      g.fillText(`${units[s.kind].name} · Σ ${s.delivered}`, p.x + 8, p.y - 6);
      g.restore();
    }
    const r = m.road,
      b = byId.get(r?.to ?? -1);
    if (r && b) {
      const a = v.toScreen(m.x, m.z, { x: 0, y: 0 }),
        end = v.toScreen(b.x, b.z, _a);
      g.lineWidth = 3;
      g.strokeStyle = "#ff942d";
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(end.x, end.y);
      g.stroke();
      const f = r.returning ? 1 - r.progress : r.progress;
      const x = a.x + (end.x - a.x) * f,
        y = a.y + (end.y - a.y) * f;
      g.fillStyle = r.progress === 1 && !r.returning ? "#ff4838" : "#ffd570";
      g.fillRect(x - 5, y - 4, 10, 8);
      g.fillText(`TITAN · Σ ${Math.floor(r.delivered)}${r.tank ? " L" : ""}`, x + 6, y + 14);
    }
    const p = v.toScreen(m.x, m.z, _a);
    g.fillStyle = m.red ? "#ff7055" : lineColor(m.trainLine ?? 1);
    if (m.freight?.hub || m.red || m.road)
      g.fillText(
        `#${m.id} · ${Object.values(m.items).reduce((a, b) => a + b, 0)}/${m.freight?.hub ? 3600 : 600}`,
        p.x + 11,
        p.y + 5,
      );
    g.fillText(`${m.trainMode === "unload" ? "▼" : "▲"} L${m.trainLine ?? 1}`, p.x + 11, p.y - 12);
  }
  for (const t of feeds.trains()) {
    const color = lineColor(t.line);
    const p = v.toScreen(t.x, t.z, _a);
    if (t.moving) {
      g.globalAlpha = 0.45 + 0.3 * Math.sin(time * 6);
      g.strokeStyle = color;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(p.x, p.y, 13, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }
    g.shadowColor = color;
    g.shadowBlur = 12;
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(p.x - 9, p.y - 5, 18, 10, 5);
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = "#02131a";
    g.lineWidth = 1.5;
    g.stroke();
    if (t.units > 0) {
      g.fillStyle = "#02131a";
      g.fillRect(p.x - 4, p.y - 2, 8, 4);
    }
  }
  g.restore();
}
