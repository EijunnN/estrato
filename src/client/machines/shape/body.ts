import { Box3, type Mesh, Triangle, type Vector3 } from "three";
import type { CylinderCollider } from "../../world/physics/Colliders";

const step = 0.2;
type Patch = { x: number; z: number; hx: number; hz: number; top: number };
const cache = new WeakMap<Mesh["geometry"], Body>();
type Body = { radius: number; patches: Patch[]; height: (x: number, z: number) => number };

/** Bake the model once in local space. The roof matters to wires, but an
 * overhead pipe must not turn an open deck into a wall. */
export function bodyOf(meshes: readonly Mesh[], floating = false): Body {
  const key = meshes[0]!.geometry;
  const known = cache.get(key);
  if (known) return known;
  const bounds = new Box3();
  for (const mesh of meshes) {
    mesh.updateMatrix();
    const g = mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    bounds.union(g.boundingBox!.clone().applyMatrix4(mesh.matrix));
  }
  const extent = Math.max(-bounds.min.x, -bounds.min.z, bounds.max.x, bounds.max.z);
  const half = Math.ceil(extent / step) + 2;
  const n = 2 * half;
  const roof = new Float32Array(n * n).fill(-Infinity);
  const walk = new Float32Array(n * n);
  const tri = new Triangle(),
    box = new Box3(),
    range = new Box3();
  const cell = (x: number) => Math.floor(x / step) + half;
  for (const mesh of meshes) {
    const g = mesh.geometry,
      p = g.getAttribute("position"),
      idx = g.index;
    const vertex = (v: Vector3, i: number) => v.fromBufferAttribute(p, idx ? idx.getX(i) : i).applyMatrix4(mesh.matrix);
    for (let i = 0; i < (idx?.count ?? p.count); i += 3) {
      vertex(tri.a, i);
      vertex(tri.b, i + 1);
      vertex(tri.c, i + 2);
      range.setFromPoints([tri.a, tri.b, tri.c]);
      const top = range.max.y;
      if (top <= 0) continue;
      for (let j = cell(range.min.z); j <= cell(range.max.z); j++)
        for (let k = cell(range.min.x); k <= cell(range.max.x); k++) {
          const at = j * n + k;
          box.min.set((k - half) * step, -100, (j - half) * step);
          box.max.set(box.min.x + step, top + 1, box.min.z + step);
          if (!box.intersectsTriangle(tri)) continue;
          roof[at] = Math.max(roof[at]!, top);
          if (range.min.y < 2.22) walk[at] = Math.max(walk[at]!, top);
        }
    }
  }
  const height = (x: number, z: number) => {
    const i = cell(x),
      j = cell(z);
    if (i < 1 || j < 1 || i >= n - 1 || j >= n - 1) return -Infinity;
    let h = -Infinity;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) h = Math.max(h, roof[(j + dz) * n + i + dx]!);
    return h;
  };
  // Merge contiguous columns into rectangles instead of registering every texel.
  for (let i = 0; i < walk.length; i++) {
    const h = walk[i]!;
    if (floating && h > 0 && h <= 0.8) walk[i] = 0.7;
    else if (h > 0)
      walk[i] = h < 0.45 ? Math.min(0.44, Math.round(h * 20) / 20) : Math.ceil(Math.max(h, roof[i]!) * 4) / 4;
  }
  const patches: Patch[] = [];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const top = walk[j * n + i]!;
      if (!top) continue;
      let w = 1,
        d = 1;
      while (i + w < n && walk[j * n + i + w] === top) w++;
      outer: while (j + d < n) {
        for (let k = 0; k < w; k++) if (walk[(j + d) * n + i + k] !== top) break outer;
        d++;
      }
      for (let k = 0; k < d; k++) walk.fill(0, (j + k) * n + i, (j + k) * n + i + w);
      patches.push({
        x: (i + w / 2 - half) * step,
        z: (j + d / 2 - half) * step,
        hx: (w * step) / 2,
        hz: (d * step) / 2,
        top,
      });
    }
  const body = { height, patches, radius: half * step * Math.SQRT2 };
  cache.set(key, body);
  return body;
}

export function walkable(body: Body, m: { x: number; z: number; rot: number }, y: number): CylinderCollider[] {
  const cos = Math.cos(m.rot),
    sin = Math.sin(m.rot);
  return body.patches.map(({ x, z, hx, hz, top }) => ({
    x: m.x + x * cos + z * sin,
    z: m.z - x * sin + z * cos,
    box: { hx, hz, cos, sin },
    radius: Math.hypot(hx, hz),
    bottom: y - 0.8,
    top: y + top,
    full: top <= 0.45 || Math.abs(top - 0.7) < 0.001,
  }));
}
