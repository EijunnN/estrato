import type { Deed } from "../../shared/orbit/catalog";
import { distance, inside, type Pilot, type Point, pilot, type rocks, type State } from "../../shared/orbit/model";
export const home = (p: Pilot) => Object.assign(p, pilot(), { zone: "station" as const });
export function move(
  p: Pilot,
  v: Point,
  s: State,
  belt: ReturnType<typeof rocks>,
  dt: number,
  note: (d: Deed) => void,
) {
  const speed = p.zone === "eva" ? 14 : 6;
  const next = { x: p.x + v.x * dt * speed, y: p.y + v.y * dt * speed, z: p.z + v.z * dt * speed };
  if (p.zone === "station") {
    next.y = 0;
    if (
      Math.max(Math.abs(next.x), Math.abs(next.z)) > 15 &&
      Math.max(Math.abs(p.x), Math.abs(p.z)) <= 15 &&
      Math.min(Math.abs(next.x), Math.abs(next.z)) > 2
    ) {
      next.x = Math.min(15, Math.max(-15, next.x));
      next.z = Math.min(15, Math.max(-15, next.z));
    }
  }
  for (const r of belt) {
    const d = distance(next, r);
    const gap = r.radius + 3.25;
    if (d > 0 && (d < gap || (p.boots && d < gap + 0.65 && v.y <= 0))) {
      for (const k of ["x", "y", "z"] as const) next[k] = r[k] + ((next[k] - r[k]) * gap) / d;
    }
  }
  if (
    Math.max(Math.abs(next.x), Math.abs(next.z)) <= 15 &&
    next.y > -2 &&
    next.y < 5.5 &&
    (Math.min(Math.abs(next.x), Math.abs(next.z)) > 2 || Math.abs(next.y) > 1.5) &&
    p.zone === "eva"
  ) {
    next.x = p.x;
    next.y = p.y;
    next.z = p.z;
  }
  const floor = inside(next.x, next.z, s.pieces) && Math.abs(next.y) < 1.6;
  const cabin = Math.max(Math.abs(next.x), Math.abs(next.z)) <= 15;
  const sealed = s.pieces.some(
    (b) => ["tube", "lock", "hab", "ring"].includes(b.kind) && Math.hypot(b.x - next.x, b.z - next.z) < 3,
  );
  if (floor && (cabin || sealed || (p.boots && v.y <= 0))) {
    next.y = 0;
    if (cabin || sealed) {
      p.zone = "station";
      p.energy = p.oxygen = 100;
    }
  } else if (p.zone === "station") {
    p.zone = "eva";
    note("eva");
  }
  if (p.zone === "eva") {
    p.oxygen -= dt * 0.45;
    p.energy -= dt * 0.42 * Math.hypot(v.x, v.y, v.z);
    if (p.oxygen <= 0 || p.energy <= 0 || Math.hypot(next.x, next.y, next.z) > 240) {
      home(p);
      return;
    }
  }
  Object.assign(p, next);
}
