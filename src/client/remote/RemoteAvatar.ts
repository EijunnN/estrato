import * as THREE from "three";
import { PLAYER } from "../../shared/data/constants";
import { PlayerFlags } from "../../shared/net/protocol";
import { characterMesh } from "../character/characterLibrary";
import { createSuitMaterial } from "../character/suitMaterial";
import { itemGeometry, itemMaterial } from "../items/itemLibrary";
import { AvatarAnimator } from "./avatar/AvatarAnimator";
import { type AvatarJoints, buildAvatarRig } from "./avatar/avatarRig";
import { makeNameTag } from "./avatar/nameTag";

/** Jetpack nozzles in the spine's frame (tp_jetpack in tools/blender/character/body.py: NOZZLES). */
const NOZZLES: Array<[number, number, number]> = [
  [-0.12, 0.1, 0.33],
  [0.12, 0.1, 0.33],
];
const FLAME = new THREE.ConeGeometry(0.045, 0.42, 10, 1, true).rotateX(Math.PI).translate(0, -0.21, 0);

/**
 * Third-person body for another player: Blender-modeled rig + animator + name plate, and what they wear: a
 * respirator, a jetpack (its nozzles flare while they fly).
 */
export class RemoteAvatar {
  readonly root = new THREE.Group();
  private readonly joints: AvatarJoints;
  private readonly animator = new AvatarAnimator();
  private readonly tag: THREE.Sprite;
  private mask: THREE.Mesh | null = null;
  private jet: THREE.Group | null = null;
  private readonly flame = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#ffb054").multiplyScalar(5),
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private time = 0;

  constructor(
    name: string,
    private readonly hue: number,
  ) {
    this.joints = buildAvatarRig(this.root, hue);
    this.tag = makeNameTag(name, hue);
    this.tag.position.y = PLAYER.HEIGHT + 0.35;
    this.root.add(this.tag);
  }

  /** Their tool just hit a deposit or a trunk (the server said so). */
  strike() {
    this.animator.strike();
  }

  /** @param vel world-space velocity estimated from interpolation */
  update(dt: number, pos: THREE.Vector3, yaw: number, pitch: number, flags: number, vel: THREE.Vector3) {
    this.root.position.copy(pos);
    this.root.rotation.set(0, yaw, 0);
    this.animator.update(this.joints, dt, yaw, pitch, flags, vel);
    const masked = (flags & PlayerFlags.Masked) !== 0;
    if (masked && !this.mask) this.wearMask();
    if (this.mask) this.mask.visible = masked;
    const jetpack = (flags & PlayerFlags.Jetpack) !== 0;
    if (jetpack && !this.jet) this.wearJetpack();
    if (!this.jet) return;
    this.jet.visible = jetpack;
    this.time += dt;
    const fire = jetpack && (flags & PlayerFlags.Thrusting) !== 0;
    const flicker = 0.8 + 0.2 * Math.sin(this.time * 47) * Math.sin(this.time * 23);
    for (const f of this.jet.children) if (f.userData.flame) f.scale.set(1, fire ? flicker : 0.001, 1);
  }

  /** The J-4 over the power pack, its two flames hidden until they fly. */
  private wearJetpack() {
    this.jet = new THREE.Group();
    const body = characterMesh("tp_jetpack", createSuitMaterial(this.hue, false));
    body.castShadow = true;
    this.jet.add(body);
    for (const [x, y, z] of NOZZLES) {
      const f = new THREE.Mesh(FLAME, this.flame);
      f.position.set(x, y, z);
      f.userData.flame = true;
      this.jet.add(f);
    }
    this.joints.spine.add(this.jet);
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
      if (o instanceof THREE.Mesh && o !== this.mask && o.material !== this.flame && !Array.isArray(o.material))
        mats.add(o.material);
    });
    for (const m of mats) m.dispose();
    this.flame.dispose();
    this.tag.material.map?.dispose();
    this.tag.material.dispose();
  }
}
