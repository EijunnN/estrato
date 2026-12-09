import { channelColor } from "../../../shared/drones/flight";
import type { MachineState } from "../../../shared/net/protocol";
import type { MapSource } from "./MapSource";
import type { MapView, Point } from "./mapView";

type G = CanvasRenderingContext2D;
const _a: Point = { x: 0, y: 0 };
const _b: Point = { x: 0, y: 0 };

/**
 * Air logistics on the map: each drone port's channel (CH n in its color, ▲ sending, ▼ receiving), a soft dashed line
 * from a flying drone's port to the port it flies to, and the drone itself as a glowing diamond where it is now.
 */
export function drawDrones(g: G, v: MapView, map: MapSource, byId: Map<number, MachineState>, time: number) {
  g.save();
  g.font = '700 12px "Chakra Petch", sans-serif';
  g.textAlign = "left";
  g.textBaseline = "middle";
  for (const m of byId.values()) {
    if (m.type !== "drone_port") continue;
    const p = v.toScreen(m.x, m.z, _a);
    g.fillStyle = channelColor(m.channel ?? 1);
    g.fillText(`${m.droneMode === "receive" ? "▼" : "▲"} CH ${m.channel ?? 1}`, p.x + 10, p.y - 12);
  }
  for (const d of map.feeds.drones()) {
    const home = byId.get(d.home);
    if (!d.away || !home) continue;
    const color = channelColor(home.channel ?? 1);
    const dst = byId.get(d.target);
    if (dst) {
      const a = v.toScreen(home.x, home.z, _a);
      const b = v.toScreen(dst.x, dst.z, _b);
      g.globalAlpha = 0.55;
      g.strokeStyle = color;
      g.lineWidth = 2;
      g.setLineDash([7, 6]);
      g.lineDashOffset = -time * 14; // the dashes march toward the receiver
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
      g.setLineDash([]);
      g.globalAlpha = 1;
    }
    const p = v.toScreen(d.x, d.z, _a);
    g.strokeStyle = color;
    g.lineWidth = 1.5;
    g.globalAlpha = 0.5 + 0.3 * Math.sin(time * 6);
    g.beginPath();
    g.arc(p.x, p.y, 13, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
    g.shadowColor = color;
    g.shadowBlur = 12;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(p.x, p.y - 8);
    g.lineTo(p.x + 8, p.y);
    g.lineTo(p.x, p.y + 8);
    g.lineTo(p.x - 8, p.y);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = "#02131a";
    g.lineWidth = 1.5;
    g.stroke();
  }
  g.restore();
}
