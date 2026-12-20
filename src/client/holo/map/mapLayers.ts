import { ITEMS } from "../../../shared/data/items";
import { MACHINES } from "../../../shared/data/machines";
import type { ResourceNodeType } from "../../../shared/data/resources";
import { FLUIDS, type FluidKind } from "../../../shared/fluids/kinds";
import { seam } from "../../../shared/mills/cycles";
import type { MachineState, PlayerInfo } from "../../../shared/net/protocol";
import { depositRadius } from "../../../shared/world/worldgen";
import { lookOf } from "../../machines/machineStatus";
import { C } from "../HoloUI";
import type { MapSource } from "./MapSource";
import type { MapView, Point } from "./mapView";

export const NET_COLORS = { cable: "#ffc04a", belt: "#ff8f4a", water: "#4fe0ff", gas: "#b6ff3a", dry: "#8a949e" };
/** A pipe on the map: cyan water and green gas as ever, every other fluid in its own color, grey when dry. */
export const pipeColor = (fluid?: FluidKind | null) =>
  !fluid ? NET_COLORS.dry : fluid === "water" || fluid === "gas" ? NET_COLORS[fluid] : FLUIDS[fluid].color;
export const ORE_COLORS: Record<ResourceNodeType, string> = {
  ferrite: "#ff8a3a",
  coal: "#3c4046",
  copper: "#4fe0b5",
  titanium: "#a58cff",
  uranium: "#5cff6a",
};
export const TONES = { ok: C.ok, idle: C.amber, bad: C.bad, passive: "#9fdcf0", research: "#b48cff" };
const SMALL = new Set(["support", "pipe_support", "pole", "power_tower", "rail_pillar"]);

type G = CanvasRenderingContext2D;
const _a: Point = { x: 0, y: 0 };
const _b: Point = { x: 0, y: 0 };

/** Working (green), idle (amber: also a paused machine, a solar panel at night or a battery at rest), cut off (red: no power, a generator
 * or turbine standing still, an empty battery), passive, or a research nexus. */
export function machineTone(m: MachineState): keyof typeof TONES {
  const def = MACHINES[m.type];
  if (m.type === "nexus") return "research";
  if (m.standby) return "idle"; // paused by a player
  if (m.type === "hydro" || m.type === "solar") return m.working ? "ok" : "idle"; // night is not a fault
  if (m.type === "battery") return (m.charge ?? 0) <= 0 ? "bad" : m.working ? "ok" : "idle";
  if (m.type === "drone_port")
    return lookOf(m).working ? "ok" : m.droneStatus === "none" || m.droneStatus === "no_power" ? "bad" : "idle";
  if (def.drawKW <= 0 && def.outputKW <= 0) return "passive";
  if (m.working) return "ok";
  return (def.drawKW > 0 && !m.powered) || def.outputKW > 0 ? "bad" : "idle";
}

/** Cables, belts and pipes as thin lines between the machines they join. */
export function drawNets(g: G, v: MapView, src: MapSource, byId: Map<number, MachineState>) {
  const line = (a: number, b: number, color: string, width: number, dash: number[]) => {
    const ma = byId.get(a);
    const mb = byId.get(b);
    if (!ma || !mb) return;
    v.toScreen(ma.x, ma.z, _a);
    v.toScreen(mb.x, mb.z, _b);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.setLineDash(dash);
    g.beginPath();
    g.moveTo(_a.x, _a.y);
    g.lineTo(_b.x, _b.y);
    g.stroke();
  };
  for (const c of src.feeds.cables()) line(c.a, c.b, NET_COLORS.cable, 1.5, [5, 3]);
  for (const b of src.feeds.belts()) line(b.from, b.to, NET_COLORS.belt, 3, []);
  for (const p of src.feeds.pipes()) line(p.a, p.b, pipeColor(p.fluid), 3, []);
  g.setLineDash([]);
}

export { drawStructures } from "./layers/structureLayer";

/** Each machine at its footprint's size, ringed in its state's color, with a two-letter tag when there is room. */
export function drawMachines(g: G, v: MapView, byId: Map<number, MachineState>) {
  for (const m of byId.values()) {
    const p = v.toScreen(m.x, m.z, _a);
    const tone = TONES[machineTone(m)];
    if (SMALL.has(m.type)) {
      // A pole is a dot; a high-voltage tower a slightly bigger diamond.
      const s = m.type === "power_tower" ? 4 : 2;
      g.fillStyle = tone;
      if (s === 2) g.fillRect(p.x - s, p.y - s, 2 * s, 2 * s);
      else g.fill(new Path2D(`M${p.x} ${p.y - s}L${p.x + s} ${p.y}L${p.x} ${p.y + s}L${p.x - s} ${p.y}Z`));
      continue;
    }
    const r = Math.max(5, MACHINES[m.type].radius * v.scale);
    g.fillStyle = "rgba(4,18,26,0.85)";
    g.strokeStyle = tone;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(p.x, p.y, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    if (r < 9) continue;
    g.fillStyle = tone;
    g.font = `700 ${Math.min(16, r * 0.9)}px "Chakra Petch", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(MACHINES[m.type].name.slice(0, 2).toUpperCase(), p.x, p.y + 1);
  }
}

/** Known deposits (walked near or scanned) in view, as crystals in their ore's color. */
export function drawDeposits(g: G, v: MapView, src: MapSource) {
  const reach = Math.hypot(v.rect.w, v.rect.h) / 2 / v.scale;
  for (const d of src.world.depositsNear(v.cx, v.cz, reach)) {
    if (!src.discovery.has(d.id)) continue;
    const p = v.toScreen(d.x, d.z, _a);
    const r = Math.max(5, depositRadius(d) * v.scale);
    g.fillStyle = ORE_COLORS[d.type];
    g.strokeStyle = d.type === "coal" ? "#d8e0e8" : "rgba(2,12,18,0.8)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(p.x, p.y - r);
    g.lineTo(p.x + r * 0.75, p.y);
    g.lineTo(p.x, p.y + r);
    g.lineTo(p.x - r * 0.75, p.y);
    g.closePath();
    g.fill();
    g.stroke();
    if (v.scale >= 4) {
      const vein = seam(d.id);
      g.save();
      g.font = "bold 12px sans-serif";
      g.textAlign = "center";
      const text = `↓ ${ITEMS[vein.item].short} ×${vein.purity}`;
      const w = g.measureText(text).width + 14;
      g.fillStyle = "#04111ce8";
      g.fillRect(p.x - w / 2, p.y + r + 2, w, 19);
      g.fillStyle = "#c7f6ff";
      g.textBaseline = "middle";
      g.fillText(text, p.x, p.y + r + 12);
      g.restore();
    }
  }
}

/** A player's arrow, pointing where they look (yaw 0 faces north, up); clamped to the map's edge when out of view. */
export function drawPlayer(g: G, v: MapView, who: PlayerInfo, x: number, z: number, yaw: number, self: boolean) {
  const p = v.toScreen(x, z, _a);
  const r = v.rect;
  const out = !v.contains(p.x, p.y);
  const px = Math.min(r.x + r.w - 10, Math.max(r.x + 10, p.x));
  const py = Math.min(r.y + r.h - 10, Math.max(r.y + 10, p.y));
  const color = `hsl(${who.hue} 95% 62%)`;
  g.save();
  g.translate(px, py);
  g.rotate(out ? Math.atan2(p.x - px, py - p.y) : -yaw);
  const s = self ? 11 : 8;
  g.beginPath();
  g.moveTo(0, -s);
  g.lineTo(s * 0.72, s * 0.8);
  g.lineTo(0, s * 0.35);
  g.lineTo(-s * 0.72, s * 0.8);
  g.closePath();
  g.fillStyle = color;
  g.strokeStyle = self ? "#ffffff" : "rgba(2,12,18,0.9)";
  g.lineWidth = 2;
  g.fill();
  g.stroke();
  g.restore();
  if (self) return;
  g.font = '700 14px "Chakra Petch", sans-serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = color;
  g.fillText(who.name, px, py + (py > r.y + r.h - 30 ? -20 : 20));
}

/** Pings: a pulsing ring in the pinger's color with their name, fading out. */
export function drawPings(g: G, v: MapView, src: MapSource, time: number) {
  for (const k of src.feeds.pings()) {
    const p = v.toScreen(k.x, k.z, _a);
    if (!v.contains(p.x, p.y)) continue;
    const color = `hsla(${k.who.hue}, 95%, 62%, ${Math.min(1, k.left * 3)})`;
    g.strokeStyle = color;
    g.lineWidth = 2.5;
    for (const ph of [0, 0.5]) {
      const t = (time * 1.2 + ph) % 1;
      g.globalAlpha = 1 - t;
      g.beginPath();
      g.arc(p.x, p.y, 6 + t * 22, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = color;
    g.beginPath();
    g.arc(p.x, p.y, 4, 0, Math.PI * 2);
    g.fill();
    g.font = '700 13px "Chakra Petch", sans-serif';
    g.textAlign = "center";
    g.fillText(k.who.name, p.x, p.y - 16);
  }
}
