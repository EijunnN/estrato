import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/** Animated pivots of the third-person body. */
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
}

const mat = (color: THREE.ColorRepresentation, roughness = 0.7, metalness = 0, emissive?: THREE.Color, ei = 0) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...(emissive ? { emissive, emissiveIntensity: ei } : {}),
  });

function limb(radius: number, length: number, m: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length - radius * 2, 5, 12), m);
  mesh.position.y = -length / 2; // hangs down from its pivot
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Procedural suit body (pivots + capsules) holding a pick; returns its joints. */
export function buildAvatarRig(root: THREE.Group, hue: number): AvatarJoints {
  const g = () => new THREE.Group();
  const j: AvatarJoints = {
    hips: g(),
    spine: g(),
    head: g(),
    shoulderL: g(),
    shoulderR: g(),
    elbowL: g(),
    elbowR: g(),
    hipL: g(),
    hipR: g(),
    kneeL: g(),
    kneeR: g(),
  };
  const suit = mat(new THREE.Color().setHSL(hue / 360, 0.85, 0.3), 0.8);
  const dark = mat("#2f3236", 0.6, 0.25);
  const glove = mat("#26282c", 0.55);
  const visor = mat("#0b1014", 0.12, 0.9, new THREE.Color("#3fd6ff"), 0.6);
  const accent = mat("#111", 0.5, 0, new THREE.Color().setHSL(hue / 360, 0.9, 0.5), 2);

  root.add(j.hips);
  j.hips.position.y = 0.98;
  // Pelvis + torso.
  const pelvis = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.18, 0.22, 2, 0.06), dark);
  j.hips.add(pelvis);
  j.hips.add(j.spine);
  j.spine.position.y = 0.08;
  const torso = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.52, 0.26, 3, 0.09), suit);
  torso.position.y = 0.28;
  const vest = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.3, 0.28, 2, 0.06), dark);
  vest.position.y = 0.36;
  const pack = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.4, 0.14, 2, 0.05), dark);
  pack.position.set(0, 0.32, 0.18);
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 0.01), accent);
  light.position.set(0, 0.45, 0.255);
  j.spine.add(torso, vest, pack, light);

  // Head: helmet + visor.
  j.spine.add(j.head);
  j.head.position.y = 0.62;
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 16), suit);
  helmet.scale.set(1, 1.05, 1.05);
  helmet.position.y = 0.1;
  const vis = new THREE.Mesh(
    new THREE.SphereGeometry(
      0.135,
      20,
      12,
      -Math.PI * 0.35 - Math.PI / 2,
      Math.PI * 0.7,
      Math.PI * 0.32,
      Math.PI * 0.3,
    ),
    visor,
  );
  vis.position.set(0, 0.1, -0.035);
  vis.scale.set(1.08, 1.05, 1.1);
  j.head.add(helmet, vis);

  // Arms.
  for (const [sh, el, side] of [
    [j.shoulderL, j.elbowL, -1],
    [j.shoulderR, j.elbowR, 1],
  ] as const) {
    j.spine.add(sh);
    sh.position.set(0.26 * side, 0.5, 0);
    sh.add(limb(0.065, 0.32, suit));
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), dark);
    sh.add(pad);
    sh.add(el);
    el.position.y = -0.3;
    el.add(limb(0.055, 0.28, suit));
    const hand = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.1, 0.09, 2, 0.03), glove);
    hand.position.y = -0.31;
    el.add(hand);
  }
  // Pick in right hand.
  const pick = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.7, 8), dark);
  handle.position.y = 0.25;
  const headM = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.36), mat("#9a9ea6", 0.35, 1));
  headM.position.set(0, 0.58, -0.04);
  pick.add(handle, headM);
  pick.position.set(0, -0.33, 0);
  pick.rotation.x = -Math.PI / 2;
  j.elbowR.add(pick);

  // Legs.
  for (const [hp, kn, side] of [
    [j.hipL, j.kneeL, -1],
    [j.hipR, j.kneeR, 1],
  ] as const) {
    j.hips.add(hp);
    hp.position.set(0.11 * side, -0.05, 0);
    hp.add(limb(0.085, 0.46, suit));
    hp.add(kn);
    kn.position.y = -0.45;
    kn.add(limb(0.07, 0.44, suit));
    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), dark);
    kneePad.position.z = -0.05;
    kn.add(kneePad);
    const boot = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.11, 0.26, 2, 0.04), dark);
    boot.position.set(0, -0.47, -0.04);
    boot.castShadow = true;
    kn.add(boot);
  }
  for (const m of [pelvis, torso, vest, pack, helmet]) m.castShadow = m.receiveShadow = true;
  return j;
}
