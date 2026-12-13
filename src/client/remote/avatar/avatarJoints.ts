import * as THREE from "three";

/**
 * Sizes of the third-person skeleton (m), as the parts are modeled (tools/blender/character). The body faces -Z;
 * limbs hang along -Y from their pivots.
 */
export const RIG = {
  HIPS_Y: 0.98,
  SPINE_Y: 0.08,
  NECK_Y: 0.62,
  /** Top of the helmet above the neck pivot. */
  HEAD_TOP: 0.265,
  SHOULDER: { x: 0.26, y: 0.5 },
  UPPER_ARM: 0.3,
  /** Elbow to the middle of the fist. */
  FOREARM: 0.33,
  HIP: { x: 0.11, y: -0.05 },
  THIGH: 0.45,
  /** Knee to the sole. */
  SHIN: 0.52,
} as const;

/** Where the right fist holds the tool (elbow frame), and the tool's grip in its own frame (toolModel.ts: GRIP_R). */
const FIST = new THREE.Vector3(0, -RIG.FOREARM, 0);
const GRIP = new THREE.Vector3(0, 0.091, 0.012);
const _g = new THREE.Vector3();

/**
 * Animated pivots of the third-person body. Angles follow the anatomy, about each joint's X axis (the body's right):
 * a hip or shoulder turns its limb forward with a positive angle, an elbow only flexes forward (≥ 0), a knee only
 * folds back (≤ 0), and the spine leans forward with a negative one.
 */
export interface AvatarJoints {
  hips: THREE.Group;
  spine: THREE.Group;
  head: THREE.Group;
  shoulderL: THREE.Group;
  shoulderR: THREE.Group;
  elbowL: THREE.Group;
  elbowR: THREE.Group;
  hipL: THREE.Group;
  hipR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  /** The field tool in the right fist (the first-person tool's frame: shaft +Y, blade -Z). */
  tool: THREE.Group;
  /** The wrist computer's screen on the left forearm (lit while its owner reads it). */
  screen: THREE.Group;
}

/** The bare skeleton under `root` (no meshes: avatarRig.ts dresses it), standing at rest. */
export function buildAvatarJoints(root: THREE.Object3D): AvatarJoints {
  const g = () => new THREE.Group();
  const j: AvatarJoints = {
    ...{ hips: g(), spine: g(), head: g(), shoulderL: g(), shoulderR: g(), elbowL: g(), elbowR: g() },
    ...{ hipL: g(), hipR: g(), kneeL: g(), kneeR: g(), tool: g(), screen: g() },
  };
  root.add(j.hips);
  j.hips.position.y = RIG.HIPS_Y;
  j.hips.add(j.spine);
  j.spine.position.y = RIG.SPINE_Y;
  j.spine.add(j.head);
  j.head.position.y = RIG.NECK_Y;
  for (const [shoulder, elbow, side] of [
    [j.shoulderL, j.elbowL, -1],
    [j.shoulderR, j.elbowR, 1],
  ] as const) {
    j.spine.add(shoulder);
    shoulder.position.set(RIG.SHOULDER.x * side, RIG.SHOULDER.y, 0);
    shoulder.add(elbow);
    elbow.position.y = -RIG.UPPER_ARM;
  }
  for (const [hip, knee, side] of [
    [j.hipL, j.kneeL, -1],
    [j.hipR, j.kneeR, 1],
  ] as const) {
    j.hips.add(hip);
    hip.position.set(RIG.HIP.x * side, RIG.HIP.y, 0);
    hip.add(knee);
    knee.position.y = -RIG.THIGH;
  }
  j.elbowR.add(j.tool);
  holdTool(j, WRIST.CARRY);
  j.elbowL.add(j.screen);
  j.screen.position.set(-0.073, -0.17, 0); // just over tp_device's display, on the forearm's outer side
  j.screen.rotation.y = -Math.PI / 2;
  j.screen.visible = false;
  return j;
}

/** How far the shaft leans forward of the forearm's line (rad): carried, cocked for a blow, snapped into it. */
export const WRIST = { CARRY: 1.22, COCKED: 1.9, STRUCK: 0.6 } as const;

/** Turn the tool in the fist to `wrist` rad between forearm and shaft, the grip staying in the hand. */
export function holdTool(j: AvatarJoints, wrist: number) {
  j.tool.rotation.x = wrist - Math.PI;
  j.tool.position.copy(FIST).sub(_g.copy(GRIP).applyEuler(j.tool.rotation));
}
