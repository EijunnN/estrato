import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { type Grade, pipeRadius } from "../../shared/hydraulics/lines";
import type { BeltPath, Heightfield, Vec3 } from "../../shared/rules/beltCurve";
import { superconducting } from "./superconducting";

/** Pipe radius and its bolted flanges' (m): they mate with the 0.3 m flanges of pumps, tanks, refineries, turbines and reactors. */
export const PIPE_R = pipeRadius(1);

/** A pipe support's hub (pipeHub.ts) reaches this far from its center: a pipe's flange sits on its drum. */
export const HUB_R = 0.36;
/** Spacing of the fluid rings and of the stilts (m). */
const RING_EVERY = 1.8;
const STILT_EVERY = 4.5;
/** A stilt only where the pipe runs at least STILT_MIN and at most STILT_MAX over the ground: higher, it hangs between supports. */
const STILT_MIN = 0.3;
const STILT_MAX = 3.5;

const UP = new THREE.Vector3(0, 1, 0);
const _t = new THREE.Vector3();
const _q = new THREE.Quaternion();

const vec = (p: Vec3, dy = 0) => new THREE.Vector3(p.x, p.y + dy, p.z);
const ahead = (p: Vec3, t: Vec3, d: number): Vec3 => ({ x: p.x + t.x * d, y: p.y + t.y * d, z: p.z + t.z * d });

/** A short cylinder (radius `r`, or `r` to `r2`) of length `h` centered at `p`, its axis along `t`. */
function collar(p: Vec3, t: Vec3, r: number, h: number, segments = 16, r2 = r): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r2, r, h, segments, 1);
  _t.set(t.x, t.y, t.z).normalize();
  g.applyQuaternion(_q.setFromUnitVectors(UP, _t));
  return g.translate(p.x, p.y, p.z);
}

/**
 * A bolted flange where the pipe ends at `end` (`inward`: along the pipe, away from the machine), its face `face` m
 * in from the end (0 on a machine's flange, HUB_R on a support's hub): the disc, a tapered weld neck and 8 bolts.
 */
function flange(out: THREE.BufferGeometry[], end: Vec3, inward: Vec3, face: number, r: number) {
  const PIPE_R = r,
    FLANGE_R = Math.max(0.38, r + 0.12);
  out.push(collar(ahead(end, inward, face + 0.09), inward, FLANGE_R, 0.18, 26));
  out.push(collar(ahead(end, inward, face + 0.3), inward, PIPE_R + 0.07, 0.26, 20, PIPE_R + 0.015));
  const side = new THREE.Vector3(inward.x, inward.y, inward.z).cross(UP);
  if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
  side.normalize();
  const up = new THREE.Vector3(inward.x, inward.y, inward.z).cross(side).normalize();
  const c = ahead(end, inward, face + 0.09);
  for (let k = 0; k < 8; k++) {
    const a = (k + 0.5) * (Math.PI / 4);
    const r = FLANGE_R - 0.06;
    const at = {
      x: c.x + (side.x * Math.cos(a) + up.x * Math.sin(a)) * r,
      y: c.y + (side.y * Math.cos(a) + up.y * Math.sin(a)) * r,
      z: c.z + (side.z * Math.cos(a) + up.z * Math.sin(a)) * r,
    };
    out.push(collar(at, inward, 0.035, 0.26, 6));
  }
}

/** The point and tangent `d` meters along the path. */
function along(path: BeltPath, d: number): { p: Vec3; t: Vec3 } {
  let i = 1;
  while (i < path.dist.length - 1 && (path.dist[i] ?? 0) < d) i++;
  const d0 = path.dist[i - 1] ?? 0;
  const d1 = path.dist[i] ?? d0;
  const k = d1 > d0 ? (d - d0) / (d1 - d0) : 0;
  const a = path.points[i - 1] as Vec3;
  const b = path.points[i] as Vec3;
  const p = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
  return { p, t: path.tangents[i] ?? { x: 0, y: 0, z: 1 } };
}

/**
 * A pipe along `path`: a thick steel tube with a bolted flange at each end (on a support's hub when `hubs` says that
 * end is one) and stout stilts down to the ground where it runs low (group 0), and wide rings plus a stripe along
 * its top that light up while fluid flows (group 1). High runs between raised supports hang free, no stilts.
 */
export function pipeGeometry(
  path: BeltPath,
  ground: Heightfield,
  hubs: { a: boolean; b: boolean } = { a: false, b: false },
  grade: Grade = 1,
): THREE.BufferGeometry {
  const PIPE_R = pipeRadius(grade);
  const bands: THREE.BufferGeometry[] = [];
  const curve = new THREE.CatmullRomCurve3(path.points.map((p) => vec(p)));
  if (grade === 4) return superconducting(curve, ground, hubs);
  const segs = Math.max(8, Math.ceil(path.length * 3));
  const steel: THREE.BufferGeometry[] = [new THREE.TubeGeometry(curve, segs, PIPE_R, 16, false)];
  const first = path.points[0] as Vec3;
  const last = path.points[path.points.length - 1] as Vec3;
  const t0 = path.tangents[0] ?? UP;
  const t1 = path.tangents[path.tangents.length - 1] ?? UP;
  flange(steel, first, t0, hubs.a ? HUB_R : 0, PIPE_R);
  flange(steel, last, { x: -t1.x, y: -t1.y, z: -t1.z }, hubs.b ? HUB_R : 0, PIPE_R);
  for (let d = STILT_EVERY; d < path.length - 1.5; d += STILT_EVERY) {
    const { p, t } = along(path, d);
    const floor = ground.height(p.x, p.z);
    const h = p.y - PIPE_R - floor;
    if (h < STILT_MIN || h > STILT_MAX) continue;
    steel.push(new THREE.CylinderGeometry(0.11, 0.14, h + 0.3, 10).translate(p.x, floor + (h - 0.3) / 2, p.z));
    steel.push(new THREE.CylinderGeometry(0.26, 0.3, 0.12, 12).translate(p.x, floor + 0.04, p.z));
    steel.push(collar(p, t, PIPE_R + 0.06, 0.26, 16));
  }
  const stripe = new THREE.CatmullRomCurve3(path.points.map((p) => vec(p, PIPE_R * 0.95)));
  const blue: THREE.BufferGeometry[] = [new THREE.TubeGeometry(stripe, segs, 0.045, 6, false)];
  for (let d = RING_EVERY / 2 + 0.4; d < path.length - 0.8; d += RING_EVERY) {
    const { p, t } = along(path, d);
    blue.push(collar(p, t, PIPE_R + 0.024, 0.073, 20));
    if (grade > 1) {
      for (const sign of [-1, 1]) bands.push(collar(ahead(p, t, sign * 0.096), t, PIPE_R + 0.034, 0.058, 20));
      if (grade === 3) steel.push(collar(p, t, PIPE_R + 0.012, 0.42, 12));
    }
  }
  if (grade > 1 && !bands.length) bands.push(collar(ahead(first, t0, 0.23), t0, PIPE_R + 0.05, 0.08));
  // Tubes and collars are indexed: merged as they are, a pipe keeps a third of the vertices it would unrolled.
  const parts = [mergeGeometries(steel), mergeGeometries(blue), ...(bands.length ? [mergeGeometries(bands)] : [])];
  for (const g of [...steel, ...blue, ...bands]) g.dispose();
  const out = mergeGeometries(
    parts.filter((g): g is THREE.BufferGeometry => !!g),
    true,
  );
  for (const g of parts) g?.dispose();
  return out ?? new THREE.BufferGeometry();
}
