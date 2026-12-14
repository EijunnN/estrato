import { channelColor } from "../../../shared/drones/flight";
import { t } from "../../../shared/i18n/t";
import type { MachineState, PlayerInfo } from "../../../shared/net/protocol";
import { lineColor } from "../../trains/ui/stationFace";

/** Something the compass points at: where, its color, a short tag and whether it is a ping (drawn bigger). */
export interface CompassMark {
  x: number;
  z: number;
  color: string;
  tag: string;
  kind: "pin" | "rover" | "nexus" | "port" | "station" | "ping" | "deposit" | "core" | "capsule";
}

/** Drone ports and train stations beyond the nearest few would only clutter the bar. */
const PORTS = 6;

/**
 * What the HUD compass shows: nexuses, the nearest drone ports and train stations, live pings, fresh deposits and the
 * Stratic Cores nearby.
 */
export function compassMarks(
  at: { x: number; z: number },
  machines: Iterable<MachineState>,
  pings: Iterable<{ who: PlayerInfo; x: number; z: number }>,
  deposits: Iterable<{ x: number; z: number; color: string; tag: string }>,
  cores: Iterable<{ x: number; z: number }> = [],
): CompassMark[] {
  const out: CompassMark[] = [];
  const ports: CompassMark[] = [];
  for (const m of machines) {
    if (m.type === "nexus") out.push({ x: m.x, z: m.z, color: "#b48cff", tag: t("hud.tagNexus"), kind: "nexus" });
    else if (m.type === "drone_port") {
      const ch = m.channel ?? 1;
      const tag = `${m.droneMode === "receive" ? "▼" : "▲"}CH${ch}`;
      ports.push({ x: m.x, z: m.z, color: channelColor(ch), tag, kind: "port" });
    } else if (m.type === "train_station") {
      const tag = `${m.trainMode === "unload" ? "▼" : "▲"}L${m.trainLine ?? 1}`;
      ports.push({ x: m.x, z: m.z, color: lineColor(m.trainLine ?? 1), tag, kind: "station" });
    }
  }
  const far = (p: CompassMark) => Math.hypot(p.x - at.x, p.z - at.z);
  out.push(...ports.sort((a, b) => far(a) - far(b)).slice(0, PORTS));
  for (const p of pings)
    out.push({ x: p.x, z: p.z, color: `hsl(${p.who.hue} 95% 62%)`, tag: p.who.name.slice(0, 8), kind: "ping" });
  for (const d of deposits) out.push({ x: d.x, z: d.z, color: d.color, tag: d.tag, kind: "deposit" });
  for (const c of cores) out.push({ x: c.x, z: c.z, color: "#c99cff", tag: t("hud.tagCore"), kind: "core" });
  return out;
}

/** Compass bearing of (x, z) from `at` in degrees: 0 north (-Z), 90 east (+X), as on the tactical map. */
export const bearing = (at: { x: number; z: number }, x: number, z: number) =>
  ((((Math.atan2(x - at.x, -(z - at.z)) * 180) / Math.PI) % 360) + 360) % 360;

/** The player's heading in degrees from their yaw (yaw 0 faces north). */
export const heading = (yaw: number) => ((((-yaw * 180) / Math.PI) % 360) + 360) % 360;

export const distanceLabel = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`);
