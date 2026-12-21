import * as THREE from "three";
import type { ItemId } from "../../shared/data/items";
import type { MachineView } from "../machines/MachineView";
import { H, W } from "./HoloUI";
import { createHoloMaterial } from "./holoMaterial";
import { buildItemModel, fitModel } from "./itemModel";
import { PREVIEW } from "./pages/chrome";

/**
 * The wrist menu's rotating 3D hologram of the selected item: machines from
 * machines.glb (running), everything else from items.glb, drawn as solid light on
 * a projector disc. Sized to fit a `size`-tall box standing on the disc.
 */
export class HoloPreview {
  readonly group = new THREE.Group();
  private readonly turntable = new THREE.Group();
  private readonly material = createHoloMaterial("#5fe6ff", { nearDepth: true });
  private readonly ring: THREE.Mesh;
  private current: ItemId | null = null;
  private machine: MachineView | null = null;
  private time = 0;

  constructor(private readonly size: number) {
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

  /** Stand on the menu panel (`pw` × `ph` m) over the pages' preview area, tilted toward the eye. */
  mount(panel: THREE.Object3D, pw: number, ph: number) {
    const x = (PREVIEW.x + PREVIEW.w / 2) / W - 0.5;
    const y = 0.5 - (PREVIEW.y + PREVIEW.h - 36) / H;
    this.group.position.set(x * pw, y * ph, 0.03);
    this.group.rotation.x = 0.32;
    this.group.traverse((o) => {
      o.renderOrder = 92;
    });
    panel.add(this.group);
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
    const model = buildItemModel(id, this.material);
    if (!model) {
      this.current = null;
      return;
    }
    this.machine = model.machine;
    fitModel(model.object, this.size);
    model.object.position.y += this.size * 0.02;
    // Drawn after the panel's frosted glass (which covers what was drawn before it).
    model.object.traverse((o) => {
      o.renderOrder = 92;
    });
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
