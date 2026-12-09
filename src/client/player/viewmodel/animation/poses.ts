import * as THREE from "three";
import { MINING } from "../../../../shared/data/constants";

/** Data for the first-person tool animation: key poses, easings and swing keyframes. */
export interface Pose {
  p: THREE.Vector3;
  q: THREE.Quaternion;
}
export const pose = (x: number, y: number, z: number, rx: number, ry: number, rz: number): Pose => ({
  p: new THREE.Vector3(x, y, z),
  q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")),
});

/** Key poses for the held field tool (camera space). */
export const POSES = {
  /** Low and to the right, the head leaning ~40° forward and in: the view stays clear. */
  rest: pose(0.42, -0.44, -0.45, -0.74, 0.35, -0.16),
  sprint: pose(0.22, -0.56, -0.4, -0.95, 0.75, 0.75),
  crouch: pose(0.39, -0.42, -0.46, -0.66, 0.32, -0.1),
  holstered: pose(0.3, -1.15, -0.3, 0.9, 0.2, -0.3),
  inspectA: pose(0.06, -0.3, -0.48, -0.35, -1.25, -0.45),
  inspectB: pose(0.0, -0.32, -0.45, 0.15, 1.35, 0.4),
  grab: pose(0.36, -0.7, -0.3, 0.6, 0.35, -0.5),
  /** Wrist menu open: the pick hangs low in the right hand. */
  menu: pose(0.36, -0.72, -0.38, 0.35, 0.25, -0.35),
  /** Hanging from a cable: the zipline's bar across the top of the view, centered between the grips (right hand right). */
  hang: pose(0.23, 0.2, -0.6, 0, 0, Math.PI / 2),
};

/** Swing keyframes: [time 0..1, pose, ease into this key]. */
export type Ease = (t: number) => number;
export const easeInOut: Ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeInQuad: Ease = (t) => t * t * t;
export const easeOut: Ease = (t) => 1 - (1 - t) ** 3;
export const easeOutBack: Ease = (t) => {
  const c1 = 1.5,
    c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};

export const SWING: Array<[number, Pose, Ease]> = [
  [0, POSES.rest, easeInOut],
  [0.3, pose(0.36, -0.24, -0.3, 0.95, 0.15, -0.35), easeInOut], // wind-up over the shoulder
  [MINING.STRIKE_AT, pose(0.1, -0.3, -0.58, -1.3, 0.06, 0.18), easeInQuad], // strike
  [0.54, pose(0.13, -0.27, -0.55, -1.1, 0.05, 0.12), easeOut], // recoil
  [1, POSES.rest, easeInOut],
];
