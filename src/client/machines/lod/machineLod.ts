import type { Mesh } from "three";
import { AO_LAYER } from "../../render/post/receiveAo";
import type { MachineLook, MachineView } from "../MachineView";
import { MACHINE_PARTS, machineLodGeometry } from "../machineLibrary";
import { localLight } from "./localLights";

export function distant(wasFar: boolean, distanceSq: number) {
  return wasFar ? distanceSq >= 58 ** 2 : distanceSq > 70 ** 2;
}

export function shadowed(wasOn: boolean, distanceSq: number, shadowDistance: number) {
  const edge = shadowDistance * 0.72;
  return wasOn ? distanceSq <= edge ** 2 : distanceSq < (edge - 5) ** 2;
}

/** Never defer a lamp transition. Stagger steady-state updates across machines. */
export class AnimationClock {
  private accumulated = 0;
  private flags = -1;
  private interval: number;
  constructor(id: number) {
    this.interval = 0.12 + (id % 13) * 0.006;
  }
  step(dt: number, distanceSq: number, look: MachineLook) {
    this.accumulated += dt;
    const flags = Number(look.working) + 2 * Number(look.powered);
    if (distanceSq > 110 ** 2 && this.flags === flags && this.accumulated < this.interval) return 0;
    this.flags = flags;
    const elapsed = this.accumulated;
    this.accumulated = 0;
    return elapsed;
  }
}

/** Per placed machine only. Keep original part transforms, lamp materials and animated children. */
export class MachineLod {
  readonly light;
  private readonly casters: Mesh[];
  private readonly clock;
  private readonly body;
  private readonly full;
  private readonly reduced;
  private far = false;
  private shadows = true;

  constructor(
    private view: MachineView,
    id: number,
    private shadowDistance: number,
  ) {
    this.clock = new AnimationClock(id);
    this.light = localLight(view);
    for (const mesh of view.meshes.values()) if (mesh.castShadow) mesh.layers.enable(AO_LAYER);
    this.casters = [...view.meshes.values()].filter((mesh) => mesh.castShadow);
    const name = MACHINE_PARTS[view.type][0];
    this.body = view.meshes.get(name)!;
    this.full = this.body.geometry;
    this.reduced = machineLodGeometry(name);
  }

  update(look: MachineLook, dt: number, eye?: { x: number; z: number; y?: number }) {
    const p = this.view.group.position;
    const d2 = eye ? (eye.x - p.x) ** 2 + (eye.z - p.z) ** 2 + ((eye.y ?? p.y) - p.y) ** 2 : 0;
    const far = distant(this.far, d2);
    if (far !== this.far && this.reduced) this.body.geometry = far ? this.reduced : this.full;
    this.far = far;
    const shadows = shadowed(this.shadows, d2, this.shadowDistance);
    if (shadows !== this.shadows) {
      for (const mesh of this.casters) mesh.castShadow = shadows;
      this.shadows = shadows;
    }
    this.view.struck = false;
    const elapsed = this.clock.step(dt, d2, look);
    if (elapsed > 0) this.view.apply(look, elapsed);
  }
}
