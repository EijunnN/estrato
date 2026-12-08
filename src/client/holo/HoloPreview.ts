import * as THREE from "three";
import type { ItemId } from "../../shared/data/items";
import type { MachineView } from "../machines/MachineView";
import { loadModels, type ModelLibrary } from "../world/models/modelLibrary";
import { createHoloMaterial } from "./holoMaterial";
import { buildItemModel, fitModel } from "./itemModel";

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

  /** Something to show (false while the page has no item: hide the whole projector). */
  get showing() {
    return this.current !== null;
  }

  show(id: ItemId | null) {
    if (id === this.current) return;
    this.current = id;
    this.machine?.dispose();
    this.machine = null;
    this.turntable.clear();
    if (!id) return;
    const model = buildItemModel(id, this.material, this.library);
    if (!model) return;
    this.machine = model.machine;
    fitModel(model.object, this.size);
    model.object.position.y += this.size * 0.02;
    this.turntable.add(model.object);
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
}
