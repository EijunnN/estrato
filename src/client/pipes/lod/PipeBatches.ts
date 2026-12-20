import * as T from "three";
import { FLUIDS } from "../../../shared/fluids/kinds";
import { pipeRadius } from "../../../shared/hydraulics/lines";
import type { PipeState } from "../../../shared/net/protocol";
import type { BeltPath } from "../../../shared/rules/beltCurve";

type Line = { state: PipeState; path: BeltPath; mesh: T.Mesh; hubs: { a: boolean; b: boolean } };
type Cell = { lines: Set<Line>; batch?: T.InstancedMesh };
const geom = new T.CylinderGeometry(1, 1, 1, 8);
const surface = new T.MeshStandardMaterial({ roughness: 0.48, metalness: 0.36 });
const up = new T.Vector3(0, 1, 0);
const colors = [0, 0x8994a4, 0xc2d5ee, 0xf2eee3, 0x326c87];
const dummy = new T.Object3D(),
  delta = new T.Vector3(),
  color = new T.Color();
function key(l: Line) {
  const p = l.path.points[l.path.points.length >> 1]!;
  return Math.floor(p.x / 64) * 131072 + Math.floor(p.z / 64);
}
export function farPipe(line: Line, eye?: T.Vector3) {
  if (!eye) return false;
  const p = line.path.points[line.path.points.length >> 1]!;
  const edge = (line.mesh.visible ? 65 : 53) + 0.5 * line.path.length;
  return (eye.x - p.x) ** 2 + (eye.y - p.y) ** 2 + (eye.z - p.z) ** 2 > edge * edge;
}
function draw(batch: T.InstancedMesh, line: Line) {
  const { path, state } = line;
  const r = pipeRadius(state.grade);
  const pts = path.points;
  const base = colors[state.grade ?? 1]!;
  const band = state.fluid ? FLUIDS[state.fluid].color : 0x555d68;
  for (let i = 0; i < pts.length - 1; i += 6) {
    const a = pts[i]!,
      b = pts[Math.min(i + 6, pts.length - 1)]!;
    delta.set(b.x - a.x, b.y - a.y, b.z - a.z);
    const len = delta.length();
    if (len < 0.0001) continue;
    dummy.quaternion.setFromUnitVectors(up, delta.divideScalar(len));
    dummy.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    dummy.scale.set(r, len + 0.08, r);
    dummy.updateMatrix();
    batch.setMatrixAt(batch.count, dummy.matrix);
    batch.setColorAt(batch.count++, color.setHex(base));
    if (i % 12 === 0) {
      dummy.scale.set(r + 0.045, 0.18, r + 0.045);
      dummy.updateMatrix();
      batch.setMatrixAt(batch.count, dummy.matrix);
      batch.setColorAt(batch.count++, color.set(band).multiplyScalar(state.flow > 0 ? 1.7 : 0.6));
    }
  }
}

/** Only rebuild cells where visibility, fluid or flow state changed. */
export class PipeBatches {
  private cells = new Map<number, Cell>();
  private dirty = new Set<number>();
  constructor(private group: T.Group) {}
  change(line: Line, add: boolean) {
    const k = key(line);
    let cell = this.cells.get(k);
    if (!cell) {
      if (!add) return;
      cell = { lines: new Set() };
      this.cells.set(k, cell);
    }
    if (add) cell.lines.add(line);
    else cell.lines.delete(line);
    this.dirty.add(k);
  }
  flush() {
    for (const k of this.dirty) {
      const cell = this.cells.get(k)!;
      let count = 0;
      for (const l of cell.lines) count += 2 * Math.ceil((l.path.points.length - 1) / 6);
      if (cell.batch && (!count || cell.batch.instanceMatrix.count < count)) {
        this.group.remove(cell.batch);
        cell.batch.dispose();
        cell.batch = undefined;
      }
      if (!count) {
        this.cells.delete(k);
        continue;
      }
      if (!cell.batch) {
        cell.batch = new T.InstancedMesh(geom, surface, Math.ceil(count * 1.25));
        this.group.add(cell.batch);
      }
      const b = cell.batch;
      b.count = 0;
      for (const line of cell.lines) draw(b, line);
      b.instanceMatrix.needsUpdate = true;
      if (b.instanceColor) b.instanceColor.needsUpdate = true;
      b.computeBoundingSphere();
    }
    this.dirty.clear();
  }
}
