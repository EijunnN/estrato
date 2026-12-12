import type * as THREE from "three";
import type { MachineType } from "../../shared/data/machines";
import { ROBOTS } from "../../shared/robots/robots";
import { damp } from "../../shared/util/math";
import type { MachineLook } from "../machines/MachineView";
import type { MachinePart } from "../machines/machineLibrary";
import { FRONTIER_TYPES } from "./frontierFaces";
import { FRONTIER_ANCHORS } from "./frontierModels";

/**
 * The moving parts of the v24 machines (MachineView hands them over): a roboport's antenna ring turns while it works,
 * a power switch's lever drops when it opens. A roboport being placed is marked (`userData.zone`) so the build mode's
 * hologram gets its coverage ring (client/robots/zoneRing.ts).
 */
export class FrontierFx {
  private turn = 0;
  private speed = 0;
  private angle = 0;

  private constructor(
    private readonly ring: THREE.Mesh | null,
    private readonly lever: THREE.Mesh | null,
  ) {}

  static for(
    type: MachineType,
    part: (name: MachinePart) => THREE.Mesh,
    group: THREE.Group,
    override?: THREE.Material,
  ) {
    if (!FRONTIER_TYPES.has(type)) return null;
    if (type === "roboport") {
      const ring = part("roboport_ring");
      ring.position.copy(FRONTIER_ANCHORS.roboportRing);
      if (override) group.userData.zone = ROBOTS.RANGE;
      return new FrontierFx(ring, null);
    }
    if (type !== "power_switch") return new FrontierFx(null, null);
    const lever = part("power_switch_lever");
    lever.position.copy(FRONTIER_ANCHORS.switchLever);
    return new FrontierFx(null, lever);
  }

  apply(look: MachineLook, dt: number) {
    if (this.ring) {
      this.speed = damp(this.speed, look.working ? 1 : 0, 1.2, dt);
      this.turn += this.speed * dt * 1.1;
      this.ring.rotation.y = this.turn;
    }
    if (!this.lever) return;
    this.angle = damp(this.angle, look.fill > 0.5 ? -1 : 0, 9, dt);
    this.lever.rotation.x = this.angle;
  }

  dispose() {}
}
