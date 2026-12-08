import * as THREE from "three";
import { PLAYER } from "../../shared/data/constants";
import { AvatarAnimator } from "./avatar/AvatarAnimator";
import { type AvatarJoints, buildAvatarRig } from "./avatar/avatarRig";
import { makeNameTag } from "./avatar/nameTag";

/** Third-person body for another player: Blender-modeled rig + animator + name plate. */
export class RemoteAvatar {
  readonly root = new THREE.Group();
  private readonly joints: AvatarJoints;
  private readonly animator = new AvatarAnimator();
  private readonly tag: THREE.Sprite;

  constructor(name: string, hue: number) {
    this.joints = buildAvatarRig(this.root, hue);
    this.tag = makeNameTag(name, hue);
    this.tag.position.y = PLAYER.HEIGHT + 0.35;
    this.root.add(this.tag);
  }

  /** @param vel world-space velocity estimated from interpolation */
  update(dt: number, pos: THREE.Vector3, yaw: number, pitch: number, flags: number, vel: THREE.Vector3) {
    this.root.position.copy(pos);
    this.root.rotation.y = yaw;
    this.animator.update(this.joints, dt, yaw, pitch, flags, vel);
  }

  dispose() {
    // Geometry is shared by every avatar (character library); only the suit material is ours.
    const mats = new Set<THREE.Material>();
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh && !Array.isArray(o.material)) mats.add(o.material);
    });
    for (const m of mats) m.dispose();
    this.tag.material.map?.dispose();
    this.tag.material.dispose();
  }
}
