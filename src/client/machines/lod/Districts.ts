import * as T from "three";
import { isBigTank, isPetro } from "../../../shared/petro/types";
import type { MachineLook, MachineView } from "../MachineView";

type View = Pick<MachineView, "group" | "type" | "meshes">;

const light = new T.MeshBasicMaterial();
type Group = { members: Map<T.Mesh, View>; batch?: T.InstancedMesh; glow: boolean; moving: boolean };
type Membership = { parts: [Group, T.Mesh][]; flags: number; fluid: MachineLook["fluid"] };
type Eye = { x: number; z: number; y?: number };
const matrix = new T.Matrix4(),
  color = new T.Color();

/** Far petro plants use their actual reduced meshes and paint, grouped by district.
 * Near the factory individual views take over, including moving parts and shadows. */
export class Districts {
  private groups = new Map<string, Group>();
  private active = new Map<View, Membership>();
  private dirty = new Set<Group>();
  private animation = 0;
  constructor(private root: T.Group) {}
  remove(view: View) {
    const old = this.active.get(view);
    if (!old) return;
    this.active.delete(view);
    view.group.visible = true;
    for (const [g, mesh] of old.parts) {
      g.members.delete(mesh);
      this.dirty.add(g);
    }
  }
  update(view: View, look: MachineLook, eye?: Eye) {
    if (!isPetro(view.type)) return;
    const p = view.group.position;
    const old = this.active.get(view);
    const d = eye ? (p.x - eye.x) ** 2 + (p.z - eye.z) ** 2 + (p.y - (eye.y ?? p.y)) ** 2 : 0;
    if (d < (old ? 85 : 98) ** 2) {
      if (old) this.remove(view);
      return;
    }
    const tank = isBigTank(view.type);
    const flags = Number(look.powered) + Number(look.working) * 2 + (tank ? 4 * Math.round(look.fill * 100) : 0);
    const fluid = tank ? look.fluid : null;
    if (old) {
      if (old.flags !== flags || old.fluid !== fluid) {
        old.fluid = fluid;
        old.flags = flags;
        for (const [g] of old.parts) if (g.glow) this.dirty.add(g);
      }
      return;
    }
    const cell = Math.floor(p.x / 112) * 131072 + Math.floor(p.z / 112);
    const parts: Membership["parts"] = [];
    for (const [name, mesh] of view.meshes) {
      const glow = name.endsWith("_lamp") || name.endsWith("_level");
      const mat = mesh.material;
      if (Array.isArray(mat)) continue;
      const key = `${cell}:${mesh.geometry.id}:${glow ? 0 : mat.id}`;
      let g = this.groups.get(key);
      if (!g) {
        g = { members: new Map(), glow, moving: name.endsWith("_rotor") };
        this.groups.set(key, g);
      }
      g.members.set(mesh, view);
      parts.push([g, mesh]);
      this.dirty.add(g);
    }
    this.active.set(view, { parts, flags, fluid });
    view.group.visible = false;
  }
  flush(dt = 0) {
    this.animation += dt;
    if (this.animation >= 0.17) {
      this.animation = 0;
      for (const g of this.groups.values()) if (g.moving) this.dirty.add(g);
    }
    if (!this.dirty.size) return;
    for (const [key, g] of this.groups) {
      if (!this.dirty.has(g)) continue;
      const n = g.members.size;
      if (g.batch && (!n || g.batch.instanceMatrix.count < n)) {
        this.root.remove(g.batch);
        g.batch.dispose();
        g.batch = undefined;
      }
      if (!n) {
        this.groups.delete(key);
        continue;
      }
      const first = g.members.keys().next().value!;
      const b = g.batch ?? new T.InstancedMesh(first.geometry, g.glow ? light : first.material, Math.ceil(n * 1.3));
      if (!g.batch) {
        this.root.add(b);
        g.batch = b;
      }
      b.count = 0;
      for (const [mesh, v] of g.members) {
        v.group.updateMatrix();
        mesh.updateMatrix();
        b.setMatrixAt(b.count, matrix.multiplyMatrices(v.group.matrix, mesh.matrix));
        if (g.glow && mesh.material instanceof T.MeshStandardMaterial)
          b.setColorAt(b.count, color.copy(mesh.material.emissive).multiplyScalar(mesh.material.emissiveIntensity));
        b.count++;
      }
      b.instanceMatrix.needsUpdate = true;
      if (b.instanceColor) b.instanceColor.needsUpdate = true;
      b.computeBoundingSphere();
    }
    this.dirty.clear();
  }
}
