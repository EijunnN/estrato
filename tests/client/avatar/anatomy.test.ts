import { expect, test } from "bun:test";
import * as THREE from "three";
import { TOOL } from "../../../src/client/player/viewmodel/rig/toolModel";
import { AvatarAnimator } from "../../../src/client/remote/avatar/AvatarAnimator";
import { buildAvatarJoints, RIG } from "../../../src/client/remote/avatar/avatarJoints";
import { MINING } from "../../../src/shared/data/constants";
import { PlayerFlags as F } from "../../../src/shared/net/protocol";
import { CAB, SEAT } from "../../../src/shared/vehicles/rover";

const DT = 1 / 60;
/** A bare avatar facing -Z (yaw 0) at `at`, animated from flags and velocity like a teammate's. */
function avatar(at = { x: 0, y: 0, z: 0 }) {
  const root = new THREE.Group();
  root.position.set(at.x, at.y, at.z);
  const j = buildAvatarJoints(root);
  const anim = new AvatarAnimator();
  const vel = new THREE.Vector3();
  const world = (o: THREE.Object3D, x = 0, y = 0, z = 0) => o.localToWorld(new THREE.Vector3(x, y, z));
  /** World positions of the points a body is judged by. */
  const points = () => {
    root.updateMatrixWorld(true);
    const side = (shoulder: THREE.Group, elbow: THREE.Group, hip: THREE.Group, knee: THREE.Group) => ({
      ...{ shoulder: world(shoulder), elbow: world(elbow), hand: world(elbow, 0, -RIG.FOREARM, 0) },
      ...{ hip: world(hip), knee: world(knee), foot: world(knee, 0, -RIG.SHIN, 0) },
      ...{ armAxis: new THREE.Vector3().setFromMatrixColumn(shoulder.matrixWorld, 0) },
      ...{ legAxis: new THREE.Vector3().setFromMatrixColumn(hip.matrixWorld, 0) },
    });
    return {
      L: side(j.shoulderL, j.elbowL, j.hipL, j.kneeL),
      R: side(j.shoulderR, j.elbowR, j.hipR, j.kneeR),
      ...{ hips: world(j.hips), neck: world(j.head), crown: world(j.head, 0, RIG.HEAD_TOP, 0) },
      tip: world(j.tool, TOOL.TIP.x, TOOL.TIP.y, TOOL.TIP.z),
      up: new THREE.Vector3().setFromMatrixColumn(j.spine.matrixWorld, 1),
    };
  };
  /** Run `seconds`; `each` sees every frame's body. */
  const run = (seconds: number, flags: number, speed = 0, each?: (p: ReturnType<typeof points>, t: number) => void) => {
    vel.set(0, 0, -speed);
    for (let t = 0; t < seconds; t += DT) {
      anim.update(j, DT, 0, 0, flags, vel);
      each?.(points(), t);
    }
    return points();
  };
  return { j, anim, run, points };
}
type Body = ReturnType<ReturnType<typeof avatar>["points"]>;
const cross = (a: THREE.Vector3, b: THREE.Vector3) => new THREE.Vector3().crossVectors(a, b);

/** No joint folds the wrong way: about its limb's own right axis, a knee only turns back, an elbow only forward. */
function anatomical(p: Body) {
  for (const s of [p.L, p.R]) {
    const thigh = s.knee.clone().sub(s.hip);
    const shin = s.foot.clone().sub(s.knee);
    expect(cross(thigh, shin).dot(s.legAxis)).toBeLessThanOrEqual(1e-6);
    const upper = s.elbow.clone().sub(s.shoulder);
    const fore = s.hand.clone().sub(s.elbow);
    expect(cross(upper, fore).dot(s.armAxis)).toBeGreaterThanOrEqual(-1e-6);
  }
}

const ACTS: Array<[name: string, flags: number, speed: number]> = [
  ["standing", F.Grounded, 0],
  ["walking", F.Grounded, 4],
  ["sprinting", F.Grounded | F.Sprinting, 8],
  ["crouched", F.Grounded | F.Crouching, 0],
  ["crouch-walking", F.Grounded | F.Crouching, 2.5],
  ["mining", F.Grounded | F.Mining, 0],
  ["holstered", F.Grounded | F.Holstered, 3],
  ["reading the wrist computer", F.Grounded | F.Menu, 0],
  ["on the zipline", F.Zipline, 12],
  ["driving", F.Driving, 0],
  ["falling", 0, 3],
  ["flying the jetpack", F.Jetpack | F.Thrusting, 5],
];

test("whatever they do, knees fold back and elbows flex forward, on every frame and through every change", () => {
  const a = avatar();
  for (const [, flags, speed] of [...ACTS, ...ACTS.toReversed()]) a.run(1.3, flags, speed, anatomical);
  a.run(1, F.Grounded, -3, anatomical); // backpedal
});

test("walking and running: arms swing against the legs, the torso leans into the run", () => {
  const a = avatar();
  let opposed = 0;
  let frames = 0;
  a.run(4, F.Grounded | F.Sprinting | F.Holstered, 8, (p, t) => {
    expect(p.up.z).toBeLessThan(0);
    if (t < 1 || Math.abs(p.L.knee.z - p.R.knee.z) < 0.15) return; // judged mid-stride, not as the legs cross
    frames++;
    // The left leg forward (-Z) goes with the right hand forward.
    if (p.L.knee.z < p.R.knee.z === p.R.hand.z < p.L.hand.z) opposed++;
  });
  expect(frames).toBeGreaterThan(60);
  expect(opposed).toBe(frames);
});

test("crouching: hips drop, thighs come forward, shins fold back under them, the torso leans forward", () => {
  const stand = avatar().run(1, F.Grounded);
  const p = avatar().run(1.5, F.Grounded | F.Crouching);
  expect(stand.hips.y - p.hips.y).toBeGreaterThan(0.3);
  expect(p.up.z).toBeLessThan(-0.2); // forward, never back
  expect(p.crown.z).toBeLessThan(p.hips.z);
  for (const s of [p.L, p.R]) {
    expect(s.knee.z).toBeLessThan(s.hip.z - 0.3); // thigh forward
    expect(s.foot.z).toBeGreaterThan(s.knee.z + 0.3); // knee bent back
    expect(Math.abs(s.foot.z - p.hips.z)).toBeLessThan(0.12); // feet under the body
    expect(Math.abs(s.foot.y)).toBeLessThan(0.06); // and on the ground
  }
});

test("a blow with the tool goes up over the shoulder and lands forward, on the first-person beat", () => {
  const a = avatar();
  a.run(1, F.Grounded);
  const rest = a.points();
  const seen: Array<{ t: number; p: Body }> = [];
  a.run(MINING.SWING_INTERVAL * 3, F.Grounded | F.Mining, 0, (p, t) => seen.push({ t, p }));
  const at = (phase: number) =>
    seen.reduce((b, s) =>
      Math.abs(s.t - phase * MINING.SWING_INTERVAL) < Math.abs(b.t - phase * MINING.SWING_INTERVAL) ? s : b,
    ).p;
  const [wound, hit] = [at(1.3), at(1 + MINING.STRIKE_AT)]; // the second swing of the chain
  expect(wound.R.hand.y).toBeGreaterThan(wound.R.shoulder.y + 0.2); // raised overhead…
  expect(wound.tip.y).toBeGreaterThan(wound.crown.y);
  expect(wound.R.hand.z).toBeLessThan(wound.R.shoulder.z); // …in front, not behind the back
  expect(hit.tip.z).toBeLessThan(wound.tip.z - 0.5); // the head travels forward (-Z) into the blow
  expect(hit.tip.z).toBeLessThan(rest.tip.z - 0.2);
  expect(hit.tip.z).toBeLessThan(hit.hips.z - 0.9);
  expect(hit.tip.y).toBeLessThan(wound.tip.y - 0.6); // and down
  expect(hit.up.z).toBeLessThan(wound.up.z - 0.2); // the torso drives it
  expect(hit.R.shoulder.z).toBeLessThan(wound.R.shoulder.z - 0.1); // shoulders turn through
  for (const { p } of seen) expect(p.tip.z).toBeLessThan(p.hips.z + 0.2); // the tool never swings behind them
  // The lowest, most forward frame of every swing is the strike frame of the first-person animation.
  for (const n of [0, 1, 2]) {
    const one = seen.filter((s) => Math.floor(s.t / MINING.SWING_INTERVAL + 1e-6) === n);
    const low = one.reduce((b, s) => (s.p.tip.z < b.p.tip.z ? s : b));
    expect(low.t / MINING.SWING_INTERVAL - n).toBeCloseTo(MINING.STRIKE_AT, 1);
  }
  // A confirmed hit pulls a swing that started late onto its impact within a few frames.
  const late = avatar();
  late.run(MINING.SWING_INTERVAL * 0.2, F.Grounded | F.Mining);
  late.anim.strike();
  const pulled = late.run(0.12, F.Grounded | F.Mining);
  expect(pulled.tip.z).toBeLessThan(hit.tip.z + 0.25);
});

test("holstered hides the tool, the wrist computer comes up in front of the chest and lights", () => {
  const a = avatar();
  expect(a.run(1, F.Grounded).R.hand.y).toBeGreaterThan(a.run(1, F.Grounded | F.Holstered).R.hand.y); // arm relaxed
  expect(a.j.tool.visible).toBe(false);
  expect(a.j.screen.visible).toBe(false);
  const p = a.run(1.2, F.Grounded | F.Menu | F.Holstered);
  expect(a.j.screen.visible).toBe(true);
  expect(p.L.hand.z).toBeLessThan(p.hips.z - 0.2); // in front of the chest
  expect(p.L.hand.y).toBeGreaterThan(p.hips.y + 0.25);
  expect(p.L.hand.y).toBeLessThan(p.neck.y);
  expect(p.L.hand.x).toBeGreaterThan(p.L.shoulder.x + 0.15); // across, toward the middle
  a.j.screen.updateMatrixWorld();
  const face = new THREE.Vector3().setFromMatrixColumn(a.j.screen.matrixWorld, 2);
  expect(face.y).toBeGreaterThan(0.5); // the screen looks up at the visor
  expect(a.run(1, F.Grounded).R.hand.y).toBeDefined();
  expect(a.j.tool.visible).toBe(true);
});

test("on the zipline both hands hold the bar overhead; at a rover's wheel they sit inside the cab", () => {
  const z = avatar();
  const p = z.run(1.2, F.Zipline, 12);
  for (const s of [p.L, p.R]) {
    expect(s.hand.y).toBeGreaterThan(p.crown.y + 0.1);
    expect(Math.abs(s.hand.z - p.neck.z)).toBeLessThan(0.25);
    expect(s.knee.z).toBeLessThan(s.hip.z); // legs hang a little bent
    expect(s.foot.y).toBeLessThan(0.25);
  }
  expect(Math.abs(p.L.hand.x - p.R.hand.x)).toBeLessThan(2 * RIG.SHOULDER.x);
  expect(z.j.tool.visible).toBe(false);

  const d = avatar(SEAT); // the rover's frame: Rovers.seat puts the avatar's origin at SEAT
  const s = d.run(1.2, F.Driving);
  const body = [s.crown, s.neck, s.hips, ...[s.L, s.R].flatMap((k) => [k.shoulder, k.elbow, k.hand, k.knee, k.foot])];
  for (const v of body) {
    for (const axis of ["x", "y", "z"] as const) {
      expect(v[axis]).toBeGreaterThanOrEqual(CAB[axis][0]);
      expect(v[axis]).toBeLessThanOrEqual(CAB[axis][1]);
    }
  }
  for (const k of [s.L, s.R]) {
    const thigh = k.knee.clone().sub(k.hip).normalize();
    const shin = k.foot.clone().sub(k.knee).normalize();
    expect(thigh.z).toBeLessThan(-0.95); // thighs level, forward: hips at a right angle
    expect(Math.abs(thigh.dot(shin))).toBeLessThan(0.15); // knees at a right angle
    expect(k.hand.z).toBeLessThan(k.shoulder.z - 0.35); // hands forward on the controls
  }
  expect(d.j.tool.visible).toBe(false);
});
