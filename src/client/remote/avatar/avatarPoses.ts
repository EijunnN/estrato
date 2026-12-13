import { MINING } from "../../../shared/data/constants";

/** Joint angles of the third-person body (rad; signs as in avatarJoints.ts) and the height of the hips. */
export interface AvatarPose {
  hipsY: number;
  /** Spine about X (negative: leaning forward) and about Y (positive: right shoulder forward). */
  lean: number;
  twist: number;
  hipL: number;
  hipR: number;
  kneeL: number;
  kneeR: number;
  /** Shoulders: flexion (forward/up), turn of the upper arm about its length, and spread (positive: toward +X). */
  armL: number;
  armLTurn: number;
  armLOut: number;
  armR: number;
  armRTurn: number;
  armROut: number;
  elbowL: number;
  elbowR: number;
  wrist: number;
}

type Part = Partial<AvatarPose>;

/** Blend the fields `to` names into `p` by `k` (0..1). */
export function blend(p: AvatarPose, to: Part, k: number) {
  if (k <= 0.001) return;
  for (const key of Object.keys(to) as Array<keyof AvatarPose>) p[key] += ((to[key] ?? p[key]) - p[key]) * k;
}

/** Deep crouch: hips down, thighs forward, shins folded back under them, the torso leaning over the knees. */
export const CROUCH: Part = { hipsY: 0.6, hipL: 1.0, hipR: 1.0, kneeL: -1.8, kneeR: -1.8, lean: -0.38 };
/** Off the ground: a leading leg tucked, arms a little out. */
export const JUMP: Part = { hipL: 0.6, hipR: 0.28, kneeL: -0.95, kneeR: -0.5, armLOut: -0.45, armROut: 0.45 };
/** Held up by the jetpack: both legs hanging a little bent, the torso balanced over the thrust. */
export const HOVER: Part = {
  ...{ hipL: 0.32, hipR: 0.2, kneeL: -0.6, kneeR: -0.42, lean: -0.1, twist: 0 },
  ...{ armL: 0.12, armR: 0.12, armLOut: -0.32, armROut: 0.32, elbowL: 0.45, elbowR: 0.45 },
};
/** Reading the wrist computer: the left forearm across the chest, its screen up toward the visor. */
export const READ: Part = { armL: 1.05, armLTurn: -1.2, armLOut: 0.1, elbowL: 1.75 };
/** Hanging from the zipline: both hands on the bar overhead, legs trailing a little bent. */
export const HANG: Part = {
  ...{ hipsY: 0.98, lean: 0.04, twist: 0, hipL: 0.3, hipR: 0.14, kneeL: -0.55, kneeR: -0.36 },
  ...{ armL: 2.85, armR: 2.85, armLOut: 0.2, armROut: -0.2, armLTurn: 0, armRTurn: 0, elbowL: 0.3, elbowR: 0.3 },
};
/** In the rover's bucket seat: hips and knees at a right angle, hands forward on the controls. */
export const SEATED: Part = {
  ...{ hipsY: 0.48, lean: 0.12, twist: 0, hipL: 1.5, hipR: 1.5, kneeL: -1.5, kneeR: -1.5 },
  ...{ armL: 0.48, armR: 0.48, armLOut: 0.1, armROut: -0.1, armLTurn: 0, armRTurn: 0, elbowL: 0.92, elbowR: 0.92 },
};
/** A blow with the tool: wound up over the right shoulder, and the moment it lands in front. */
const WOUND: Part = {
  ...{ armR: 1.9, armRTurn: 0, armROut: 0.1, elbowR: 0.5, wrist: 1.9, twist: -0.38, lean: 0.07 },
  ...{ armL: 1.25, armLTurn: -0.6, armLOut: 0.15, elbowL: 1.3 },
};
const STRUCK: Part = {
  ...{ armR: 0.85, armRTurn: 0, armROut: -0.12, elbowR: 0.3, wrist: 0.6, twist: 0.32, lean: -0.3 },
  ...{ armL: 0.7, armLTurn: -0.5, armLOut: 0.2, elbowL: 0.75 },
};

const smooth = (t: number) => t * t * (3 - 2 * t);
const WIND_UP = 0.3; // as the first-person swing (viewmodel/animation/poses.ts: SWING)
const RECOIL = 0.54;

/**
 * Lay a swing at time `t` (0..1 of MINING.SWING_INTERVAL) over `p`, on the first-person swing's beat: up over the
 * shoulder until WIND_UP, down and forward into the blow at MINING.STRIKE_AT, a short recoil, back to rest.
 */
export function swing(p: AvatarPose, t: number) {
  const S = MINING.STRIKE_AT;
  if (t < WIND_UP) return blend(p, WOUND, smooth(t / WIND_UP));
  if (t >= RECOIL) return blend(p, STRUCK, 1 - smooth((t - RECOIL) / (1 - RECOIL)));
  // Down into the blow (accelerating, as the first-person keys do), then a small bounce off what it hit.
  const raise = t < S ? 1 - ((t - WIND_UP) / (S - WIND_UP)) ** 3 : 0.14 * Math.sin((Math.PI * (t - S)) / (RECOIL - S));
  const at: Part = {};
  for (const key of Object.keys(STRUCK) as Array<keyof AvatarPose>)
    at[key] = (STRUCK[key] ?? 0) + ((WOUND[key] ?? 0) - (STRUCK[key] ?? 0)) * raise;
  blend(p, at, 1);
}
