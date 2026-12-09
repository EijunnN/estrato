import * as THREE from "three";
import { PLAYER } from "../../shared/data/constants";
import { PlayerFlags } from "../../shared/net/protocol";
import { itemGeometry, itemMaterial } from "../items/itemLibrary";
import { AvatarAnimator } from "./avatar/AvatarAnimator";
import { type AvatarJoints, buildAvatarRig } from "./avatar/avatarRig";
import { makeNameTag } from "./avatar/nameTag";

/** Third-person body for another player: Blender-modeled rig + animator + name plate (and a respirator when worn). */
export class RemoteAvatar {
  readonly root = new THREE.Group();
  private readonly joints: AvatarJoints;
  private readonly animator = new AvatarAnimator();
  private readonly tag: THREE.Sprite;
  private mask: THREE.Mesh | null = null;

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
    const masked = (flags & PlayerFlags.Masked) !== 0;
    if (masked && !this.mask) this.wearMask();
    if (this.mask) this.mask.visible = masked;
  }

  /** The respirator item model over the lower half of the helmet, facing forward (-Z). */
  private wearMask() {
    const geo = itemGeometry("respirator");
    if (!geo) return; // items still loading: try next frame
    this.mask = new THREE.Mesh(geo, itemMaterial());
    this.mask.position.set(0, -0.09, -0.1);
    this.mask.rotation.y = Math.PI;
    this.mask.scale.setScalar(1.05);
    this.joints.head.add(this.mask);
  }

  dispose() {
    // Geometry is shared by every avatar (character library); only the suit material is ours.
    const mats = new Set<THREE.Material>();
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh && o !== this.mask && !Array.isArray(o.material)) mats.add(o.material);
    });
    for (const m of mats) m.dispose();
    this.tag.material.map?.dispose();
    this.tag.material.dispose();
  }
}
