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
    if (m.type !== "train_station") continue;
    const p = v.toScreen(m.x, m.z, _a);
    g.fillStyle = lineColor(m.trainLine ?? 1);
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
