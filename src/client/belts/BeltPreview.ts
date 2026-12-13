import * as THREE from "three";
import type { BeltTier } from "../../shared/data/ports";
import type { BeltPath } from "../../shared/rules/beltCurve";
import { conduitGeometry } from "../gravity/conduit/conduitGeometry";
import { createHoloMaterial } from "../holo/holoMaterial";
import { MachineView } from "../machines/MachineView";
import type { Ground } from "../world/streaming/Ground";
import { beltGeometry } from "./beltGeometry";

const OK = new THREE.Color("#5dffa8");
const BAD = new THREE.Color("#ff5040");
/** The hologram belt is rebuilt at most this often (s): building it every frame is wasted work. */
const REBUILD_EVERY = 1 / 20;

/**
 * The hologram of a belt about to be laid: the band along its curve and, if
 * the click would place one, a support standing at its end. Green when the
 * server will accept it, red when not.
 */
export class BeltPreview {
  readonly group = new THREE.Group();
  private readonly material = createHoloMaterial(OK, { opacity: 0.85 });
  private readonly band = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
  private ghost: MachineView | null = null;
  private time = 0;
  private rebuildIn = 0;

  constructor(private readonly ground: Ground) {
    this.band.frustumCulled = false;
    this.band.visible = false;
    this.group.add(this.band);
  }

  /** Show `path` (null: no band; `tier` 3: as a conduit) and a support at `support` (null: none). */
  show(
    path: BeltPath | null,
    good: boolean,
    support: { x: number; y: number; z: number; rot: number } | null,
    dt: number,
    tier: BeltTier = 1,
  ) {
    this.time += dt;
    this.material.uniforms.uColor!.value.copy(good ? OK : BAD);
    this.material.uniforms.uTime!.value = this.time;
    this.rebuildIn -= dt;
    this.band.visible = !!path;
    if (path && this.rebuildIn <= 0) {
      this.rebuildIn = REBUILD_EVERY;
      this.band.geometry.dispose();
      this.band.geometry = (tier === 3 ? conduitGeometry : beltGeometry)(path, this.ground);
    }
    this.showGhost(support);
  }

  hide() {
    this.band.visible = false;
    this.showGhost(null);
  }

  private showGhost(at: { x: number; y: number; z: number; rot: number } | null) {
    if (at && !this.ghost) {
      this.ghost = new MachineView("support", this.material, this.material);
      this.group.add(this.ghost.group);
    } else if (!at && this.ghost) {
      this.group.remove(this.ghost.group);
      this.ghost.dispose();
      this.ghost = null;
    }
    if (this.ghost && at) {
      this.ghost.group.position.set(at.x, at.y + 0.02, at.z);
      this.ghost.group.rotation.y = at.rot;
    }
  }
}
