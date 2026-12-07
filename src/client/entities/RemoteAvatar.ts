import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { MINING, PLAYER } from "../../shared/constants";
import { clamp, damp } from "../../shared/math";
import { PlayerFlags } from "../../shared/protocol";

const mat = (color: THREE.ColorRepresentation, roughness = 0.7, metalness = 0, emissive?: THREE.Color, ei = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...(emissive ? { emissive, emissiveIntensity: ei } : {}) });

function limb(radius: number, length: number, m: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length - radius * 2, 5, 12), m);
  mesh.position.y = -length / 2; // hangs down from its pivot
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Third-person body for other players. Procedural rig (pivots + capsules) with
 * a velocity-driven gait, crouch, airborne pose, head look and a mining swing
 * synced to the same timing as the first-person animation.
 */
export class RemoteAvatar {
  readonly root = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly spine = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly shoulderL = new THREE.Group();
  private readonly shoulderR = new THREE.Group();
  private readonly elbowL = new THREE.Group();
  private readonly elbowR = new THREE.Group();
  private readonly hipL = new THREE.Group();
  private readonly hipR = new THREE.Group();
  private readonly kneeL = new THREE.Group();
  private readonly kneeR = new THREE.Group();
  private readonly tag: THREE.Sprite;

  private phase = 0;
  private speed = 0;
  private crouch = 0;
  private air = 0;
  private miningT = -1;
  private time = Math.random() * 10;

  constructor(name: string, hue: number) {
    const suit = mat(new THREE.Color().setHSL(hue / 360, 0.85, 0.3), 0.8);
    const dark = mat("#2f3236", 0.6, 0.25);
    const glove = mat("#26282c", 0.55);
    const visor = mat("#0b1014", 0.12, 0.9, new THREE.Color("#3fd6ff"), 0.6);
    const accent = mat("#111", 0.5, 0, new THREE.Color().setHSL(hue / 360, 0.9, 0.5), 2);

    this.root.add(this.hips);
    this.hips.position.y = 0.98;
    // Pelvis + torso.
    const pelvis = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.18, 0.22, 2, 0.06), dark);
    this.hips.add(pelvis);
    this.hips.add(this.spine);
    this.spine.position.y = 0.08;
    const torso = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.52, 0.26, 3, 0.09), suit);
    torso.position.y = 0.28;
    const vest = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.3, 0.28, 2, 0.06), dark);
    vest.position.y = 0.36;
    const pack = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.4, 0.14, 2, 0.05), dark);
    pack.position.set(0, 0.32, 0.18);
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 0.01), accent);
    light.position.set(0, 0.45, 0.255);
    this.spine.add(torso, vest, pack, light);

    // Head: helmet + visor.
    this.spine.add(this.head);
    this.head.position.y = 0.62;
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 16), suit);
    helmet.scale.set(1, 1.05, 1.05);
    helmet.position.y = 0.1;
    const vis = new THREE.Mesh(new THREE.SphereGeometry(0.135, 20, 12, -Math.PI * 0.35 - Math.PI / 2, Math.PI * 0.7, Math.PI * 0.32, Math.PI * 0.3), visor);
    vis.position.set(0, 0.1, -0.035);
    vis.scale.set(1.08, 1.05, 1.1);
    this.head.add(helmet, vis);

    // Arms.
    for (const [sh, el, side] of [[this.shoulderL, this.elbowL, -1], [this.shoulderR, this.elbowR, 1]] as const) {
      this.spine.add(sh);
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
    this.elbowR.add(pick);

    // Legs.
    for (const [hp, kn, side] of [[this.hipL, this.kneeL, -1], [this.hipR, this.kneeR, 1]] as const) {
      this.hips.add(hp);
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

    this.tag = makeNameTag(name, hue);
    this.tag.position.y = PLAYER.HEIGHT + 0.35;
    this.root.add(this.tag);
  }

  /**
   * @param vel world-space velocity estimated from interpolation
   */
  update(dt: number, pos: THREE.Vector3, yaw: number, pitch: number, flags: number, vel: THREE.Vector3) {
    this.time += dt;
    this.root.position.copy(pos);
    this.root.rotation.y = yaw;

    const grounded = (flags & PlayerFlags.Grounded) !== 0;
    const crouching = (flags & PlayerFlags.Crouching) !== 0;
    const sprinting = (flags & PlayerFlags.Sprinting) !== 0;
    const mining = (flags & PlayerFlags.Mining) !== 0;

    const hs = Math.hypot(vel.x, vel.z);
    this.speed = damp(this.speed, grounded ? hs : 0, 10, dt);
    this.crouch = damp(this.crouch, crouching ? 1 : 0, 10, dt);
    this.air = damp(this.air, grounded ? 0 : 1, 12, dt);
    const stride = sprinting ? 2.5 : crouching ? 1.25 : 1.75;
    this.phase += (this.speed / stride) * Math.PI * dt;

    const w = clamp(this.speed / 5, 0, 1.6);
    const s = Math.sin(this.phase);
    const c = Math.cos(this.phase);
    const legAmp = 0.55 * w + this.crouch * 0.1;

    // Movement direction relative to facing (for backpedal).
    const fwd = -(vel.x * Math.sin(yaw) + vel.z * Math.cos(yaw));
    const dirSign = fwd < -0.3 ? -1 : 1;

    // Legs.
    this.hipL.rotation.x = -s * legAmp * dirSign - this.crouch * 0.9 - this.air * 0.6;
    this.hipR.rotation.x = s * legAmp * dirSign - this.crouch * 0.9 - this.air * 0.3;
    this.kneeL.rotation.x = Math.max(0, c) * 0.9 * w + this.crouch * 1.5 + this.air * 1.0;
    this.kneeR.rotation.x = Math.max(0, -c) * 0.9 * w + this.crouch * 1.5 + this.air * 0.6;

    // Hips/torso.
    this.hips.position.y = 0.98 - this.crouch * 0.38 + Math.abs(c) * 0.04 * w - this.air * 0.05;
    this.hips.rotation.y = s * 0.12 * w;
    const breathe = Math.sin(this.time * 1.7) * 0.015;
    this.spine.rotation.set(0.08 * w + (sprinting ? 0.15 : 0) + this.crouch * 0.25 + breathe, -s * 0.18 * w, 0);
    this.head.rotation.set(clamp(pitch, -1.2, 1.2) - this.spine.rotation.x * 0.8, s * 0.1 * w, 0);

    // Arms (counter-swing).
    const armAmp = 0.45 * w;
    this.shoulderL.rotation.set(s * armAmp * dirSign + this.air * -0.8, 0, -0.12 - this.air * 0.4);
    this.elbowL.rotation.x = -0.25 - 0.35 * w;
    let rx = -s * armAmp * dirSign - 0.25;
    let ex = -0.55;
    // Mining swing loop (same timing as first person).
    if (mining || this.miningT >= 0) {
      if (this.miningT < 0) this.miningT = 0;
      this.miningT += dt / MINING.SWING_INTERVAL;
      if (this.miningT >= 1) this.miningT = mining ? 0 : -1;
      const t = Math.max(this.miningT, 0);
      const raise = t < 0.3 ? smooth(t / 0.3) : t < 0.42 ? 1 - Math.pow((t - 0.3) / 0.12, 2) * 1.6 : -0.6 + smooth((t - 0.42) / 0.58) * 0.6;
      rx = -1.4 - raise * 1.4;
      ex = -0.4 - Math.max(raise, 0) * 0.9;
      this.shoulderL.rotation.x = rx * 0.8;
      this.elbowL.rotation.x = ex;
      this.spine.rotation.x += -raise * 0.15 + 0.12;
    }
    this.shoulderR.rotation.set(rx, 0, 0.12 + this.air * 0.4);
    this.elbowR.rotation.x = ex;
  }

  dispose() {
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
    (this.tag.material as THREE.SpriteMaterial).map?.dispose();
    this.tag.material.dispose();
  }
}

const smooth = (t: number) => t * t * (3 - 2 * t);

function makeNameTag(name: string, hue: number): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.font = "600 30px system-ui, sans-serif";
  const w = Math.min(240, g.measureText(name).width + 36);
  g.fillStyle = "rgba(10,12,16,0.6)";
  g.beginPath();
  g.roundRect((256 - w) / 2, 10, w, 44, 12);
  g.fill();
  g.fillStyle = `hsl(${hue} 90% 60%)`;
  g.fillRect((256 - w) / 2 + 10, 28, 8, 8);
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(name, 128 + 6, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(1.2, 0.3, 1);
  return sprite;
}
