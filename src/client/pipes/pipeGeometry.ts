import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { BeltPath, Heightfield, Vec3 } from "../../shared/rules/beltCurve";

/** Pipe radius, flange radius, and spacing of the blue rings and of the stilts (m). */
export const PIPE_R = 0.17;
const FLANGE_R = 0.29;
const RING_EVERY = 2.2;
const STILT_EVERY = 4.5;
/** A stilt only where the pipe runs at least this high over the ground. */
const STILT_MIN = 0.3;

const UP = new THREE.Vector3(0, 1, 0);
const _t = new THREE.Vector3();
const _q = new THREE.Quaternion();

const vec = (p: Vec3, dy = 0) => new THREE.Vector3(p.x, p.y + dy, p.z);

/** A short cylinder of radius `r` and length `h` centered at `p`, its axis along `t`. */
function collar(p: Vec3, t: Vec3, r: number, h: number, segments = 16): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, h, segments, 1);
  _t.set(t.x, t.y, t.z).normalize();
  g.applyQuaternion(_q.setFromUnitVectors(UP, _t));
  return g.translate(p.x, p.y, p.z);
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
 * A water pipe along `path`: a steel tube with a flange at each end and stilts
 * down to the ground where it runs high (group 0), and blue rings plus a stripe
 * along its top that light up while water flows (group 1).
 */
export function pipeGeometry(path: BeltPath, ground: Heightfield): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(path.points.map((p) => vec(p)));
  const segs = Math.max(8, Math.ceil(path.length * 3));
  const steel: THREE.BufferGeometry[] = [new THREE.TubeGeometry(curve, segs, PIPE_R, 12, false)];
  const first = path.points[0] as Vec3;
  const last = path.points[path.points.length - 1] as Vec3;
  steel.push(collar(first, path.tangents[0] ?? UP, FLANGE_R, 0.14));
  steel.push(collar(last, path.tangents[path.tangents.length - 1] ?? UP, FLANGE_R, 0.14));
  for (let d = STILT_EVERY; d < path.length - 1.5; d += STILT_EVERY) {
    const { p, t } = along(path, d);
    const floor = ground.height(p.x, p.z);
    const h = p.y - PIPE_R - floor;
    if (h < STILT_MIN) continue;
    steel.push(new THREE.CylinderGeometry(0.06, 0.08, h + 0.3, 8).translate(p.x, floor + (h - 0.3) / 2, p.z));
    steel.push(collar(p, t, PIPE_R + 0.05, 0.22, 12));
  }
  const stripe = new THREE.CatmullRomCurve3(path.points.map((p) => vec(p, PIPE_R * 0.93)));
  const blue: THREE.BufferGeometry[] = [new THREE.TubeGeometry(stripe, segs, 0.032, 6, false)];
  for (let d = RING_EVERY / 2; d < path.length - 0.5; d += RING_EVERY) {
    const { p, t } = along(path, d);
    blue.push(collar(p, t, PIPE_R * 1.13, 0.08, 14));
  }
  const parts = [
    mergeGeometries(steel.map((g) => g.toNonIndexed())),
    mergeGeometries(blue.map((g) => g.toNonIndexed())),
  ];
  for (const g of [...steel, ...blue]) g.dispose();
  const out = mergeGeometries(
    parts.filter((g): g is THREE.BufferGeometry => !!g),
    true,
  );
  for (const g of parts) g?.dispose();
  return out ?? new THREE.BufferGeometry();
}
