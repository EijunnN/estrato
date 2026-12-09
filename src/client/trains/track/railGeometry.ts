import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { pointAt, type Vec3 } from "../../../shared/rules/beltCurve";
import type { RailPath } from "../../../shared/trains/railCurve";

/**
 * The track's look (the profile train_station.py's track() draws): two rails 1.5 m apart, their heads at the path,
 * on concrete sleepers every 0.65 m that lie on a steel box girder 2.2 m wide (it is the bridge deck over water).
 */
export const TRACK = { GAUGE: 1.5, SLEEPER_EVERY: 0.65, SLEEPER_W: 2.6, GIRDER_W: 2.2 };

/** A cross-section as (sideways, up) points: each pair of neighbors is one face swept along the path. */
type Profile = ReadonlyArray<readonly [number, number]>;

const rail = (x: number): Profile => [
  [x - 0.04, -0.16],
  [x - 0.04, -0.02],
  [x - 0.055, 0],
  [x + 0.055, 0],
  [x + 0.04, -0.02],
  [x + 0.04, -0.16],
];
const G = TRACK.GIRDER_W / 2;
const GIRDER: Profile = [
  [-G, -0.32],
  [-G, -0.82],
  [G, -0.82],
  [G, -0.32],
  [-G, -0.32],
];

/** Sweep `profile` along the path, each face with its own (flat) normals. */
function sweep(path: RailPath, profile: Profile): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const cx = profile.reduce((s, p) => s + p[0], 0) / profile.length;
  const cy = profile.reduce((s, p) => s + p[1], 0) / profile.length;
  const n = path.points.length;
  for (let e = 0; e + 1 < profile.length; e++) {
    const [ax, ay] = profile[e] as readonly [number, number];
    const [bx, by] = profile[e + 1] as readonly [number, number];
    let [nx, ny] = [by - ay, -(bx - ax)];
    if (nx * ((ax + bx) / 2 - cx) + ny * ((ay + by) / 2 - cy) < 0) [nx, ny] = [-nx, -ny];
    const l = Math.hypot(nx, ny) || 1;
    [nx, ny] = [nx / l, ny / l];
    const base = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const p = path.points[i] as Vec3;
      const t = path.tangents[i] as Vec3;
      const h = Math.hypot(t.x, t.z) || 1;
      const [sx, sz] = [-t.z / h, t.x / h];
      for (const [x, y] of [
        [ax, ay],
        [bx, by],
      ] as const)
        pos.push(p.x + sx * x, p.y + y, p.z + sz * x);
      for (let k = 0; k < 2; k++) nor.push(sx * nx, ny, sz * nx);
    }
    // Wind each quad so it faces its normal.
    const p0 = path.points[0] as Vec3;
    const p1 = path.points[1] as Vec3;
    const t0 = path.tangents[0] as Vec3;
    const h0 = Math.hypot(t0.x, t0.z) || 1;
    const side = new THREE.Vector3(-t0.z / h0, 0, t0.x / h0);
    const across = side
      .clone()
      .multiplyScalar(bx - ax)
      .add(new THREE.Vector3(0, by - ay, 0));
    const along = new THREE.Vector3(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z);
    const want = side.multiplyScalar(nx).add(new THREE.Vector3(0, ny, 0));
    const flip = across.cross(along).dot(want) < 0;
    for (let i = 0; i + 1 < n; i++) {
      const [a, b, c, d] = [base + i * 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2];
      if (flip) idx.push(a, c, b, a, d, c);
      else idx.push(a, b, c, a, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** The rails (group 0) and the girder under them (group 1) along `path`. */
export function trackGeometry(path: RailPath): THREE.BufferGeometry {
  const half = TRACK.GAUGE / 2;
  const parts = [mergeGeometries([sweep(path, rail(-half)), sweep(path, rail(half))]), sweep(path, GIRDER)].filter(
    (g): g is THREE.BufferGeometry => !!g,
  );
  return mergeGeometries(parts, true) ?? new THREE.BufferGeometry();
}

const _o = new THREE.Object3D();
const _p: Vec3 = { x: 0, y: 0, z: 0 };
const _d: Vec3 = { x: 0, y: 0, z: 1 };
let sleeper: THREE.BufferGeometry | null = null;

/** The sleepers along `path`, one instance each (top 0.16 m under the rail heads, lying on the girder). */
export function sleepers(path: RailPath, material: THREE.Material): THREE.InstancedMesh {
  sleeper ??= new THREE.BoxGeometry(TRACK.SLEEPER_W, 0.16, 0.26);
  const count = Math.max(1, Math.floor(path.length / TRACK.SLEEPER_EVERY));
  const mesh = new THREE.InstancedMesh(sleeper, material, count);
  for (let i = 0; i < count; i++) {
    pointAt(path, (i + 0.5) * (path.length / count), _p, _d);
    _o.position.set(_p.x, _p.y - 0.24, _p.z);
    _o.rotation.set(-Math.atan2(_d.y, Math.hypot(_d.x, _d.z)), Math.atan2(_d.x, _d.z), 0, "YXZ");
    _o.updateMatrix();
    mesh.setMatrixAt(i, _o.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}
