import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { Simplex2 } from "../../../shared/util/noise";

/** Geometry primitives for procedural plants. */
/** Tapered tube along a polyline (trunks, limbs, twigs). */
export function tube(points: THREE.Vector3[], r0: number, r1: number, radial: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = Math.max(2, (points.length - 1) * 3);
  const geo = new THREE.TubeGeometry(curve, segs, 1, radial, false);
  // TubeGeometry has constant radius: rescale rings by taper.
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const r = r0 + (r1 - r0) * t;
    curve.getPointAt(t, c);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      p.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, p.x, p.y, p.z);
    }
  }
  geo.deleteAttribute("uv");
  geo.computeVertexNormals();
  return geo;
}

/** Lumpy foliage blob with baked AO-ish vertex color (darker underneath / inside). */
export function blob(
  center: THREE.Vector3,
  radius: number,
  detail: number,
  seed: number,
  canopyCenter: THREE.Vector3,
  tint: THREE.Color,
): THREE.BufferGeometry {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(radius, detail);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  g = mergeVertices(g);
  const n = new Simplex2(seed);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();
    const d =
      1 + n.noise(dir.x * 2.1 + dir.y, dir.z * 2.1 - dir.y) * 0.22 + n.noise(dir.x * 5, dir.z * 5 + dir.y * 3) * 0.08;
    v.multiplyScalar(d);
    v.y *= 0.82;
    v.add(center);
    pos.setXYZ(i, v.x, v.y, v.z);
    // AO: underside and canopy core darker, top brighter.
    const up = dir.y * 0.5 + 0.5;
    const out = Math.min(1, v.clone().sub(canopyCenter).length() / (radius * 2.2));
    const k = 0.45 + 0.35 * up + 0.25 * out;
    col[i * 3] = tint.r * k;
    col[i * 3 + 1] = tint.g * k;
    col[i * 3 + 2] = tint.b * k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

export function cone(
  y: number,
  radius: number,
  height: number,
  radial: number,
  rot: number,
  tint: THREE.Color,
  shade: number,
): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(radius, height, radial, 2, true);
  g.deleteAttribute("uv");
  g.rotateY(rot);
  // Droop the rim a little for a softer silhouette.
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i);
    const t = (py + height / 2) / height; // 0 rim .. 1 tip
    const rimDroop = (1 - t) * (1 - t) * 0.25 * radius;
    pos.setY(i, py + y - rimDroop);
    const k = (0.5 + 0.5 * t) * shade;
    col[i * 3] = tint.r * k;
    col[i * 3 + 1] = tint.g * k;
    col[i * 3 + 2] = tint.b * k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
