import type { ResourceNodeType } from "../../../shared/data/resources";
import { pieceTop, type StructureState } from "../../../shared/data/structures";
import type { WorldGen } from "../../../shared/world/worldgen";
import type { Audio } from "../Audio";
import type { Pos } from "../sfx";

// Heel resonance, sole texture, release time and relative level.
const soles = {
  grass: [111, 2350, 0.145, 0.09],
  sand: [84, 3300, 0.19, 0.105],
  snow: [145, 1650, 0.215, 0.15],
  rock: [103, 950, 0.107, 0.17],
  water: [180, 890, 0.245, 0.22],
  concrete: [92, 1320, 0.098, 0.2],
  metal: [182, 2770, 0.115, 0.124],
} as const;
export type Surface = keyof typeof soles;
export function surface(
  world: Pick<WorldGen, "normal" | "biomeWeights">,
  pieces: Iterable<StructureState>,
  p: Pos,
  belt: boolean,
  depth: number,
): Surface {
  if (belt) return "metal";
  for (const s of pieces) {
    if (Math.abs(s.x - p.x) > 6 || Math.abs(s.z - p.z) > 6) continue;
    const top = pieceTop(s, p.x, p.z);
    if (top !== null && Math.abs(top - p.y) < 0.18)
      return s.type === "foundation" || s.type === "ramp" ? "concrete" : "metal";
  }
  if (depth > 0.03) return "water";
  const [grass, sand, snow, toxic] = world.biomeWeights(p.x, p.z);
  if (world.normal(p.x, p.z)[1]! < 0.82 || toxic >= Math.max(grass, sand, snow)) return "rock";
  return grass >= Math.max(sand, snow) ? "grass" : sand > snow ? "sand" : "snow";
}
export function foot(a: Audio, s: Surface, strength: number, event: "step" | "jump" | "land" = "step", pos?: Pos) {
  const [base, f, d, v] = soles[s];
  const pitch = 0.91 + Math.random() * 0.18;
  const k = (pos ? 0.36 : 1) * (event === "land" ? 0.8 + Math.min(1.55, strength / 10) : 0.46 + strength * 0.61);
  const jump = event === "jump";
  a.burst({
    type: "lowpass",
    freq: base * 4 * pitch,
    dur: jump ? 0.08 : event === "land" ? 0.24 : 0.126,
    gain: 0.235 * k,
    q: 0.6,
    pos,
  });
  a.burst(
    {
      type: "bandpass",
      freq: f * pitch,
      sweepTo: f * (s === "water" ? 2.6 : 0.55),
      q: s === "snow" ? 1.6 : 0.76,
      attack: jump ? 0.045 : 0.009,
      dur: d * (jump ? 1.5 : 1),
      gain: v * k,
      pos,
    },
    0.01,
  );
  if (s === "metal" || s === "concrete") a.tone(base * pitch, 0.21, k * 0.049, "triangle", pos);
  if (s === "metal") a.tone(base * 3.21 * pitch, 0.29, k * 0.024, "sine", pos, 0.018);
  if (s === "water" || s === "snow" || s === "grass")
    a.burst({ type: "bandpass", freq: f * 1.6 * pitch, dur: d * 0.75, gain: v * k * 0.68, pos }, d * 0.33);
}
export const oreTone = { copper: 841, coal: 305, ferrite: 1120, titanium: 1510, uranium: 678, metal: 480 };
export function impact(a: Audio, kind: ResourceNodeType | "metal", pos?: Pos) {
  const hz = oreTone[kind] * (0.96 + 0.08 * Math.random());
  a.burst({ type: "lowpass", freq: kind === "metal" ? 2200 : 1280, dur: 0.18, gain: 0.48, q: 0.85, pos });
  a.burst({ type: "bandpass", freq: 3100, dur: 0.084, gain: 0.19, pos });
  a.tone(hz, kind === "coal" ? 0.096 : 0.36, 0.078, "triangle", pos);
  if (kind !== "coal")
    a.tone(hz * (kind === "uranium" ? 1.51 : 2.28), kind === "metal" ? 0.51 : 0.24, 0.034, "sine", pos, 0.012);
}
