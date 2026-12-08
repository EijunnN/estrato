import * as THREE from "three";
import type { ItemId } from "../../shared/data/items";
import { MACHINE_FOR_ITEM } from "../../shared/data/machines";
import { MachineView } from "../machines/MachineView";
import { loadModels, type ModelLibrary } from "../world/models/modelLibrary";
import { createHoloMaterial } from "./holoMaterial";

const WORLD_MODEL: Partial<Record<ItemId, string>> = { ferrite_ore: "rock_1_lod0", branches: "branches_0_lod0" };

/**
 * The wrist menu's rotating 3D hologram of the selected item: machines from
 * machines.glb (running), resources from world.glb, all drawn as solid light on
 * a projector disc. Sized to fit a `size`-tall box standing on the disc.
 */
export class HoloPreview {
  readonly group = new THREE.Group();
  private readonly turntable = new THREE.Group();
  private readonly material = createHoloMaterial("#5fe6ff", { nearDepth: true });
  private readonly ring: THREE.Mesh;
  private current: ItemId | null = null;
  private machine: MachineView | null = null;
  private library: ModelLibrary | null = null;
  private time = 0;

  constructor(private readonly size: number) {
    loadModels().then(
      (lib) => {
        this.library = lib;
        const id = this.current;
        this.current = null;
        if (id) this.show(id);
      },
      () => undefined,
    );
    const ringMat = createHoloMaterial("#5fe6ff", { nearDepth: true, opacity: 0.8 });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(size * 0.5, size * 0.56, 48), ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(size * 0.48, 48),
      createHoloMaterial("#2a9fd0", { nearDepth: true, opacity: 0.35 }),
    );
    disc.rotation.x = -Math.PI / 2;
    this.group.add(this.turntable, this.ring, disc);
  }

  show(id: ItemId) {
    if (id === this.current) return;
    this.current = id;
    this.machine?.dispose();
    this.machine = null;
    this.turntable.clear();
    const model = this.build(id);
    if (!model) return;
    const box = new THREE.Box3().setFromObject(model);
    const dims = box.getSize(new THREE.Vector3());
    const s = this.size / Math.max(dims.y, dims.x * 0.8, dims.z * 0.8, 1e-3);
    const center = box.getCenter(new THREE.Vector3());
    model.position.set(-center.x * s, -box.min.y * s + this.size * 0.02, -center.z * s);
    model.scale.setScalar(s);
    this.turntable.add(model);
  }

  update(dt: number) {
    this.time += dt;
    this.turntable.rotation.y += dt * 0.6;
    this.ring.rotation.z -= dt * 0.8;
    for (const m of [this.material, this.ring.material]) {
      if (m instanceof THREE.ShaderMaterial) m.uniforms.uTime!.value = this.time;
    }
    this.machine?.apply({ working: true, powered: true, fill: 0.6, load: 0.7 }, dt);
  }

  private build(id: ItemId): THREE.Object3D | null {
    const type = MACHINE_FOR_ITEM[id];
    if (type) {
      this.machine = new MachineView(type, this.material, this.material);
      this.machine.group.traverse((o) => {
        o.frustumCulled = false;
      });
      return this.machine.group;
    }
    if (id === "logs") return this.logs();
    const name = WORLD_MODEL[id];
    if (!name || !this.library) return null;
    const mesh = new THREE.Mesh(this.library(name), this.material);
    mesh.frustumCulled = false;
    return mesh;
  }

  /** A small stack of cut logs (no world model: logs only exist as loot). */
  private logs(): THREE.Object3D {
    const g = new THREE.Group();
    const geo = new THREE.CylinderGeometry(0.16, 0.16, 1.2, 14);
    geo.rotateZ(Math.PI / 2);
    const spots: Array<[number, number, number]> = [
      [0, 0.16, -0.17],
      [0.05, 0.16, 0.17],
      [-0.03, 0.44, 0],
    ];
    for (const [x, y, z] of spots) {
      const m = new THREE.Mesh(geo, this.material);
      m.position.set(x, y, z);
      m.frustumCulled = false;
      g.add(m);
    }
    return g;
  }
}
