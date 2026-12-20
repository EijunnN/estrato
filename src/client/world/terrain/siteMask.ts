import { Vector4 } from "three";
import { WORLD } from "../../../shared/data/constants";
import { MACHINES } from "../../../shared/data/machines";
import { isRoof, STRUCTURE, type StructureState } from "../../../shared/data/structures";
import type { MachineState } from "../../../shared/net/protocol";
import type { Heightfield } from "../../../shared/rules/beltCurve";
import { TRUNK_RADIUS } from "../../../shared/world/vegetation";

export const MAX_SITES = 40;
export const GRASS_EDGE = 0.6;
export const GRAVEL_EDGE = 1.25;
export let buildRevision = 0;
export const hiddenBush = (species: number, x: number, z: number) =>
  TRUNK_RADIUS[species] === 0 && siteDistance(x, z, 2.5) < 2.5;
export let siteVersion = 0;
export const siteUniforms = {
  uSites: { value: Array.from({ length: MAX_SITES }, () => new Vector4()) },
  uSiteCount: { value: 0 },
  uSiteBounds: { value: new Vector4() },
};

type Machine = Pick<MachineState, "x" | "z" | "y" | "type"> & Partial<Pick<MachineState, "id" | "road">>;
type Site = { x: number; z: number; radius: number; square: boolean; distance: number };

/** Negative signed distance inside a footprint. Floor pieces only rotate by quarter turns. */
export const GLSL_SITES = /* glsl */ `
uniform vec4 uSites[${MAX_SITES}];
uniform int uSiteCount;
uniform vec4 uSiteBounds;
float siteDistance(vec2 p) {
  float d = 1000.0;
  if (any(lessThan(p,uSiteBounds.xy)) || any(greaterThan(p,uSiteBounds.zw))) return d;
  for (int i=0; i<uSiteCount; ++i) {
    vec4 s = uSites[i];
    vec2 v = abs(p-s.xy);
    d = min(d, (s.w > 0.5 ? max(v.x,v.y) : length(v)) - s.z);
  }
  return d;
}
`;

// All builds, including elevated modules and distant sites outside the GPU shortlist.
// Index the footprint once per building revision, then query only overlapping cells.
const roads: { x: number; z: number }[] = [];
const cells = new Map<number, Omit<Site, "distance">[]>();
const cell = (x: number) => Math.floor(x / 32);
const key = (x: number, z: number) => x * 1048576 + z;
export function indexSites(machines: Iterable<Machine>, structures: Iterable<StructureState>) {
  buildRevision++;
  cells.clear();
  function add(x: number, z: number, radius: number, square: boolean) {
    const site = { x, z, radius, square };
    for (let i = cell(x - radius); i <= cell(x + radius); i++)
      for (let j = cell(z - radius); j <= cell(z + radius); j++) {
        const id = key(i, j);
        const bucket = cells.get(id);
        if (bucket) bucket.push(site);
        else cells.set(id, [site]);
      }
  }
  const stations = new Map<number, Machine>();
  for (const m of machines) {
    add(m.x, m.z, MACHINES[m.type].radius, false);
    if (m.type === "train_station" && m.id !== undefined) stations.set(m.id, m);
  }
  // Rebuild the road footprint together with the stations.
  roads.length = 0;
  for (const a of stations.values()) {
    const b = a.road && stations.get(a.road.to);
    if (!b) continue;
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const steps = Math.ceil(Math.min(480, Math.hypot(dx, dz)) / 3);
    for (let i = 1; i < steps; i++) {
      const x = a.x + (dx * i) / steps,
        z = a.z + (dz * i) / steps;
      add(x, z, 2.95, false);
      roads.push({ x, z });
    }
  }
  for (const s of structures) add(s.x, s.z, s.type === "pillar" ? STRUCTURE.PILLAR / 2 : STRUCTURE.GRID / 2, true);
}

/** With range, test all nearby builds. Otherwise match the GPU ground-contact shortlist. */
export function siteDistance(x: number, z: number, range?: number) {
  if (range !== undefined) {
    let best = Infinity;
    for (let i = cell(x - range); i <= cell(x + range); i++)
      for (let j = cell(z - range); j <= cell(z + range); j++) {
        const sites = cells.get(key(i, j));
        if (!sites) continue;
        for (const s of sites) {
          const dx = Math.abs(s.x - x),
            dz = Math.abs(s.z - z);
          best = Math.min(best, (s.square ? Math.max(dx, dz) : Math.sqrt(dx * dx + dz * dz)) - s.radius);
        }
      }
    return best;
  }
  const {
    uSiteCount,
    uSites,
    uSiteBounds: { value: b },
  } = siteUniforms;
  if (x < b.x || x > b.z || z < b.y || z > b.w) return Infinity;
  let d = Infinity;
  for (let i = 0; i < uSiteCount.value; i++) {
    const s = uSites.value[i]!;
    const dx = Math.abs(s.x - x),
      dz = Math.abs(s.y - z);
    d = Math.min(d, (s.w ? Math.max(dx, dz) : Math.sqrt(dx * dx + dz * dz)) - s.z);
  }
  return d;
}

/** Only consider nearby ground contacts. The flag in w distinguishes square slabs from machines. */
export function nearestSites(
  ground: Heightfield,
  machines: Iterable<Machine>,
  floors: Iterable<StructureState>,
  x: number,
  z: number,
) {
  siteVersion++;
  const sites: Site[] = [];
  function add(p: Machine | StructureState, radius: number, square: boolean, depth: number) {
    const distance = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (distance > 80 ** 2) return;
    const h = ground.height(p.x, p.z);
    if (h < WORLD.SEA_LEVEL || (p.y !== undefined && (p.y - h > depth || h - p.y > 1))) return;
    sites.push({ x: p.x, z: p.z, radius, square, distance });
  }
  for (const f of floors) {
    if (f.type === "foundation") add(f, STRUCTURE.GRID / 2, true, STRUCTURE.SLAB + STRUCTURE.FOOTING + 0.1);
    if (isRoof(f.type)) add(f, STRUCTURE.GRID / 2, true, STRUCTURE.ROOF);
    if (f.type === "pillar") add(f, STRUCTURE.PILLAR / 2, true, 0.3);
    if (f.type === "ramp") add(f, STRUCTURE.GRID / 2, true, 0.6);
  }
  for (const m of machines) {
    const def = MACHINES[m.type];
    if (!def.onWater) add(m, def.radius, false, 0.45);
  }
  for (const p of roads) {
    const distance = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (distance < 40 ** 2) sites.push({ ...p, radius: 3.1, square: false, distance });
  }
  sites.sort((a, b) => a.distance - b.distance);
  const { uSites, uSiteCount, uSiteBounds } = siteUniforms;
  uSiteCount.value = Math.min(MAX_SITES, sites.length);
  const b = uSiteBounds.value.set(1e30, 1e30, -1e30, -1e30);
  for (let i = 0; i < uSiteCount.value; i++) {
    const s = sites[i]!;
    uSites.value[i]!.set(s.x, s.z, s.radius, Number(s.square));
    const r = s.radius + GRAVEL_EDGE + 0.5;
    b.x = Math.min(b.x, s.x - r);
    b.y = Math.min(b.y, s.z - r);
    b.z = Math.max(b.z, s.x + r);
    b.w = Math.max(b.w, s.z + r);
  }
}
