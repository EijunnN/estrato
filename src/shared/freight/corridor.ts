import { WORLD } from "../data/constants";
import { circleOverPiece, pieceSpan, type StructureState } from "../data/structures";
import type { Heightfield } from "../rules/beltCurve";

type Site = {
  freight?: { service?: import("./fleet").Service };
  x: number;
  z: number;
  id?: number;
  road?: { to: number };
};

export function roadProfile(a: Site, b: Site, world: Heightfield, margin = 7.5) {
  const yaw = Math.atan2(b.x - a.x, b.z - a.z),
    sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  const length = Math.hypot(b.x - a.x, b.z - a.z) - 2 * margin;

  const n = Math.ceil(length / 4),
    step = length / n;
  const x = a.x + margin * sin,
    z = a.z + margin * cos;
  const ys = Array.from(
    { length: n + 1 },
    (_, i) =>
      Math.max(
        WORLD.SEA_LEVEL + 0.95,
        ...[-2, 0, 2].map((w) => world.height(x + i * step * sin + w * cos, z + i * step * cos - w * sin)),
      ) + 0.25,
  );
  for (let i = 1; i <= n; i++) ys[i] = Math.max(ys[i]!, ys[i - 1]! - 0.22 * step);
  for (let i = n - 1; i >= 0; i--) ys[i] = Math.max(ys[i]!, ys[i + 1]! - 0.22 * step);

  return { x, z, yaw, sin, cos, n, step, length, ys };
}
type Profile = ReturnType<typeof roadProfile>;
export function roadHit(r: Profile, p: Site, lo: number, hi: number, radius: number) {
  const dx = p.x - r.x,
    dz = p.z - r.z;
  const u = Math.max(0, Math.min(r.length, dx * r.sin + dz * r.cos));
  if (Math.hypot(dx - r.sin * u, dz - r.cos * u) > 2.75 + radius) return false;
  const i = Math.min(r.n - 1, Math.floor(u / r.step));
  const y = r.ys[i]! + (r.ys[i + 1]! - r.ys[i]!) * (u / r.step - i);
  return lo < y + 3.9 && hi > y - 0.32;
}
export function pieceBlocks(r: Profile, s: StructureState) {
  const [lo, hi] = pieceSpan(s);
  for (let i = 0; i <= r.n * 4; i++) {
    const u = (i * r.step) / 4;
    const p = { x: r.x + r.sin * u, z: r.z + r.cos * u };
    if (circleOverPiece(s, p.x, p.z, 2.8) && roadHit(r, p, lo, hi, 0)) return true;
  }
  return false;
}
const corridors = new WeakMap<
  Site,
  { world: Heightfield; ax: number; az: number; bx: number; bz: number; profile: Profile }
>();
function cachedProfile(a: Site, b: Site, world: Heightfield) {
  const prev = corridors.get(a);
  if (prev && prev.world === world && prev.ax === a.x && prev.az === a.z && prev.bx === b.x && prev.bz === b.z)
    return prev.profile;
  const profile = roadProfile(a, b, world);
  corridors.set(a, { world, ax: a.x, az: a.z, bx: b.x, bz: b.z, profile });
  return profile;
}
const traces = new WeakMap<Site[], { world: Heightfield; profiles: Profile[] }>();
export function traceProfiles(path: Site[], world: Heightfield) {
  const old = traces.get(path);
  if (old?.world === world) return old.profiles;
  const profiles: Profile[] = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!,
      b = path[i]!;
    if (a.x !== b.x || a.z !== b.z) profiles.push(roadProfile(a, b, world, 0));
  }
  traces.set(path, { world, profiles });
  return profiles;
}
export function obstructsRoad(all: Iterable<Site>, world: Heightfield, hit: (r: Profile) => boolean) {
  const sources: Site[] = [];
  const ends = new Map<number, Site>();
  for (const m of all) {
    const s = m.freight?.service;
    if (s?.kind === "record" && traceProfiles(s.path, world).some(hit)) return true;
    if (m.road) sources.push(m);
    if (m.id !== undefined && "type" in m && m.type === "train_station") ends.set(m.id, m);
  }
  for (const a of sources) {
    const b = ends.get(a.road!.to);
    if (b && hit(cachedProfile(a, b, world))) return true;
  }
  return false;
}
