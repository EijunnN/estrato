import * as THREE from "three";
import type { BeltPath, Heightfield, Vec3 } from "../../shared/rules/beltCurve";

/** Half the band's width, how far its surface sits under the port line, and texture tile length (m). */
export const BAND_HALF = 0.3;
export const BAND_DROP = 0.03;
export const TILE = 0.8;
const PILLAR_EVERY = 6;

export interface Part {
  pos: number[];
  nor: number[];
  uv: number[];
  idx: number[];
}
export const part = (): Part => ({ pos: [], nor: [], uv: [], idx: [] });

/** At each sample: the point, its side (horizontal, to the right of travel) and up (normal to the band). */
export interface Frame {
  p: Vec3;
  side: Vec3;
  up: Vec3;
}

export function frames(path: BeltPath): Frame[] {
  return path.points.map((p, i) => {
    const t = path.tangents[i] ?? { x: 0, y: 0, z: 1 };
    const l = Math.hypot(t.x, t.z) || 1;
    const side = { x: -t.z / l, y: 0, z: t.x / l };
    // up = side × t
    const up = { x: side.y * t.z - side.z * t.y, y: side.z * t.x - side.x * t.z, z: side.x * t.y - side.y * t.x };
    return { p, side, up };
  });
}

const at = (f: Frame, s: number, u: number): Vec3 => ({
  x: f.p.x + f.side.x * s + f.up.x * u,
  y: f.p.y + f.side.y * s + f.up.y * u - BAND_DROP,
  z: f.p.z + f.side.z * s + f.up.z * u,
});

/** Sweep a profile (counter-clockwise in side/up coordinates, so faces point out) along the belt, flat-shaded per side. */
export function sweep(out: Part, fs: Frame[], dist: number[], shape: Array<[number, number]>, closed = true) {
  const edges = closed ? shape.length : shape.length - 1;
  for (let k = 0; k < edges; k++) {
    const [s0, u0] = shape[k] as [number, number];
    const [s1, u1] = shape[(k + 1) % shape.length] as [number, number];
    const ns = u1 - u0;
    const nu = -(s1 - s0);
    const nl = Math.hypot(ns, nu) || 1;
    const base = out.pos.length / 3;
    fs.forEach((f, i) => {
      for (const [s, u, across] of [
        [s0, u0, 0],
        [s1, u1, 1],
      ] as const) {
        const v = at(f, s, u);
        out.pos.push(v.x, v.y, v.z);
        out.nor.push(
          (f.side.x * ns + f.up.x * nu) / nl,
          (f.side.y * ns + f.up.y * nu) / nl,
          (f.side.z * ns + f.up.z * nu) / nl,
        );
        out.uv.push(across, (dist[i] ?? 0) / TILE);
      }
      if (i === 0) return;
      const a = base + (i - 1) * 2;
      out.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    });
  }
}

/** An upright box: center, half sizes along a horizontal axis `ax` (unit), up, and the other horizontal axis. */
function box(out: Part, c: Vec3, ax: Vec3, hx: number, hy: number, hz: number) {
  const az = { x: -ax.z, y: 0, z: ax.x };
  const faces: Array<[Vec3, Vec3, Vec3, number, number, number]> = [
    [ax, { x: 0, y: 1, z: 0 }, az, hx, hy, hz],
    [{ x: -ax.x, y: 0, z: -ax.z }, { x: 0, y: 1, z: 0 }, { x: -az.x, y: 0, z: -az.z }, hx, hy, hz],
    [az, { x: 0, y: 1, z: 0 }, { x: -ax.x, y: 0, z: -ax.z }, hz, hy, hx],
    [{ x: -az.x, y: 0, z: -az.z }, { x: 0, y: 1, z: 0 }, ax, hz, hy, hx],
    [{ x: 0, y: 1, z: 0 }, az, ax, hy, hz, hx],
    [{ x: 0, y: -1, z: 0 }, ax, az, hy, hx, hz],
  ];
  for (const [n, u, v, d, hu, hv] of faces) {
    const base = out.pos.length / 3;
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      out.pos.push(
        c.x + n.x * d + u.x * hu * a + v.x * hv * b,
        c.y + n.y * d + u.y * hu * a + v.y * hv * b,
        c.z + n.z * d + u.z * hu * a + v.z * hv * b,
      );
      out.nor.push(n.x, n.y, n.z);
      out.uv.push(0, 0);
    }
    out.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

/** Stands under the belt every few meters where it runs a little above the ground (not next to the machines; high up, between raised supports, it hangs free). */
export function pillars(out: Part, path: BeltPath, ground: Heightfield) {
  for (let d = PILLAR_EVERY / 2; d < path.length - 1.2; d += PILLAR_EVERY) {
    if (d < 1.2) continue;
    const i = path.dist.findIndex((x) => x >= d);
    const p = path.points[i];
    const t = path.tangents[i];
    if (!p || !t) continue;
    const g = ground.height(p.x, p.z);
    const top = p.y - BAND_DROP - 0.09;
    if (top - g < 0.2 || top - g > 3.5) continue;
    const l = Math.hypot(t.x, t.z) || 1;
    const along = { x: t.x / l, y: 0, z: t.z / l };
    const side = { x: -along.z, y: 0, z: along.x };
    for (const s of [-1, 1]) {
      const c = { x: p.x + side.x * s * 0.26, y: (top + g - 0.4) / 2, z: p.z + side.z * s * 0.26 };
      box(out, c, along, 0.045, (top - g + 0.4) / 2, 0.045);
    }
    box(out, { x: p.x, y: top - 0.03, z: p.z }, side, 0.34, 0.03, 0.05);
  }
}

/**
 * A belt along `path`: group 0 is the band's top (UV v in tiles along the belt,
 * for the scrolling chevrons), group 1 the metal: side rails, the belly under
 * the band and the stands down to the ground.
 */
export function beltGeometry(path: BeltPath, ground: Heightfield): THREE.BufferGeometry {
  const fs = frames(path);
  const band = part();
  const metal = part();
  sweep(
    band,
    fs,
    path.dist,
    [
      [BAND_HALF, 0],
      [-BAND_HALF, 0],
    ],
    false,
  );
  sweep(metal, fs, path.dist, [
    [-BAND_HALF + 0.02, -0.07],
    [BAND_HALF - 0.02, -0.07],
    [BAND_HALF, -0.005],
    [-BAND_HALF, -0.005],
  ]);
  for (const s of [-1, 1]) {
    const x = s * (BAND_HALF + 0.03);
    sweep(metal, fs, path.dist, [
      [x - 0.03, -0.08],
      [x + 0.03, -0.08],
      [x + 0.03, 0.07],
      [x - 0.03, 0.07],
    ]);
  }
  pillars(metal, path, ground);
  return assemble([band, metal]);
}

/** One geometry of `parts`, each its own material group (in order). */
export function assemble(parts: Part[]): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const attr = (key: "pos" | "nor" | "uv", size: number) =>
    new THREE.Float32BufferAttribute(
      parts.flatMap((p) => p[key]),
      size,
    );
  geo.setAttribute("position", attr("pos", 3));
  geo.setAttribute("normal", attr("nor", 3));
  geo.setAttribute("uv", attr("uv", 2));
  const index: number[] = [];
  let base = 0;
  parts.forEach((p, group) => {
    geo.addGroup(index.length, p.idx.length, group);
    for (const i of p.idx) index.push(i + base);
    base += p.pos.length / 3;
  });
  geo.setIndex(index);
  geo.computeBoundingSphere();
  return geo;
}
