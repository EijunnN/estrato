import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/**
 * Patch a material so its depth is compressed into the nearest 5% of the depth
 * range: the first-person rig never clips into world geometry, with no extra
 * render pass or depth clear.
 */
export function viewModelMaterial(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial(params);
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      "#include <project_vertex>",
      "#include <project_vertex>\ngl_Position.z = gl_Position.z * 0.05 - 0.95 * gl_Position.w;",
    );
  };
  m.customProgramCacheKey = () => "viewmodel-v1";
  return m;
}

/** Local layout of the mining pick (handle along +Y, spike toward -Z). */
export const TOOL = {
  GRIP_R: new THREE.Vector3(0, 0.09, 0),
  GRIP_L: new THREE.Vector3(0, 0.37, 0),
  HEAD_Y: 0.64,
  /** Point used for hit effects (spike tip). */
  TIP: new THREE.Vector3(0, 0.62, -0.26),
};

const UP = new THREE.Vector3(0, 1, 0);

interface ArmParts {
  shoulder: THREE.Vector3;
  upper: THREE.Group;
  fore: THREE.Group;
  hand: THREE.Group;
  pole: THREE.Vector3;
  side: 1 | -1;
}

/**
 * Procedural first-person rig: two arms (suit sleeves + gloves) solved with
 * analytic two-bone IK onto grip points of a held tool. Animation code only
 * drives the tool pose; hands, elbows and shoulders follow naturally.
 */
export class ViewModel {
  /** Attach to camera. */
  readonly root = new THREE.Group();
  /** Receives sway/bob/landing offsets. */
  readonly pivot = new THREE.Group();
  /** Animated by ViewModelAnimator. */
  readonly tool = new THREE.Group();
  readonly upperLen = 0.31;
  readonly foreLen = 0.29;
  private readonly arms: ArmParts[];
  private readonly accentMat: THREE.MeshStandardMaterial;
  readonly screenMat: THREE.MeshStandardMaterial;

  constructor(hue: number) {
    this.root.add(this.pivot);
    this.pivot.add(this.tool);

    const suit = viewModelMaterial({ color: new THREE.Color().setHSL(hue / 360, 0.85, 0.3), roughness: 0.8 });
    const suitDark = viewModelMaterial({ color: "#2f3236", roughness: 0.65, metalness: 0.2 });
    const glove = viewModelMaterial({ color: "#26282c", roughness: 0.55, metalness: 0.05 });
    const glovePad = viewModelMaterial({ color: "#3b3e44", roughness: 0.4, metalness: 0.4 });
    this.accentMat = viewModelMaterial({ color: "#111", emissive: new THREE.Color().setHSL(hue / 360, 0.9, 0.5), emissiveIntensity: 2.2 });
    this.screenMat = viewModelMaterial({ color: "#0b0f12", emissive: new THREE.Color("#35d0ff"), emissiveIntensity: 1.4, roughness: 0.2 });
    const metal = viewModelMaterial({ color: "#9a9ea6", roughness: 0.32, metalness: 1 });
    const darkMetal = viewModelMaterial({ color: "#3a3d42", roughness: 0.45, metalness: 0.9 });
    const composite = viewModelMaterial({ color: "#1e1f22", roughness: 0.5, metalness: 0.1 });
    const rubber = viewModelMaterial({ color: "#121314", roughness: 0.9 });

    this.buildTool(metal, darkMetal, composite, rubber);

    this.arms = [
      this.buildArm(1, suit, suitDark, glove, glovePad),
      this.buildArm(-1, suit, suitDark, glove, glovePad),
    ];

    this.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = false;
        o.receiveShadow = true;
        o.frustumCulled = false;
      }
    });
  }

  setVisible(v: boolean) {
    this.root.visible = v;
  }

  private buildTool(metal: THREE.Material, darkMetal: THREE.Material, composite: THREE.Material, rubber: THREE.Material) {
    const t = this.tool;
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      t.add(mesh);
      return mesh;
    };
    // Handle + grip wrap + pommel.
    add(new THREE.CylinderGeometry(0.017, 0.019, 0.7, 12), composite, 0, 0.33, 0);
    add(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 12), rubber, 0, 0.1, 0);
    for (let i = 0; i < 6; i++) add(new THREE.TorusGeometry(0.022, 0.0035, 6, 16), rubber, 0, 0.02 + i * 0.033, 0, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.026, 0.02, 0.035, 12), darkMetal, 0, -0.01, 0);
    add(new THREE.CylinderGeometry(0.021, 0.021, 0.16, 12), rubber, 0, 0.37, 0);
    // Collar and head block.
    add(new THREE.CylinderGeometry(0.026, 0.024, 0.06, 12), darkMetal, 0, 0.58, 0);
    add(new RoundedBoxGeometry(0.06, 0.085, 0.11, 2, 0.01), darkMetal, 0, HEAD(), 0);
    // Spike (forward, slightly curved down: two tapered segments).
    add(new THREE.CylinderGeometry(0.022, 0.03, 0.12, 8), metal, 0, HEAD() + 0.004, -0.11, -Math.PI / 2 - 0.08);
    add(new THREE.ConeGeometry(0.022, 0.13, 8), metal, 0, HEAD() - 0.01, -0.225, -Math.PI / 2 - 0.22);
    // Hammer face (back).
    add(new THREE.CylinderGeometry(0.034, 0.03, 0.08, 14), metal, 0, HEAD(), 0.09, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 14), darkMetal, 0, HEAD(), 0.134, Math.PI / 2);
    // Glowing accent strips on both sides of the head.
    add(new THREE.BoxGeometry(0.004, 0.012, 0.075), this.accentMat, 0.031, HEAD() + 0.018, 0);
    add(new THREE.BoxGeometry(0.004, 0.012, 0.075), this.accentMat, -0.031, HEAD() + 0.018, 0);
    // Bolts.
    for (const s of [1, -1]) add(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 8), metal, 0.031 * s, HEAD() - 0.02, 0.02, 0, 0, Math.PI / 2);
  }

  private buildArm(side: 1 | -1, suit: THREE.Material, suitDark: THREE.Material, glove: THREE.Material, pad: THREE.Material): ArmParts {
    const upper = new THREE.Group();
    const fore = new THREE.Group();
    const hand = new THREE.Group();
    this.pivot.add(upper, fore, hand);

    // Upper arm: padded sleeve along +Y.
    const ua = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, this.upperLen - 0.05, 6, 14), suit);
    ua.position.y = this.upperLen / 2;
    upper.add(ua);
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), suitDark);
    pauldron.position.y = 0.02;
    pauldron.scale.set(1, 0.8, 1);
    upper.add(pauldron);

    // Forearm: sleeve, padded panel and cuff ring at the wrist.
    const fa = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, this.foreLen - 0.07, 6, 14), suit);
    fa.position.y = this.foreLen / 2 - 0.01;
    fore.add(fa);
    const panel = new THREE.Mesh(new RoundedBoxGeometry(0.05, this.foreLen * 0.55, 0.035, 2, 0.012), suitDark);
    panel.position.set(0.035 * side, this.foreLen * 0.45, 0.02);
    fore.add(panel);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.05, 0.06, 16), suitDark);
    cuff.position.y = this.foreLen - 0.03;
    fore.add(cuff);
    if (side === -1) {
      // Wrist computer on the left arm.
      const dev = new THREE.Mesh(new RoundedBoxGeometry(0.075, 0.09, 0.03, 2, 0.008), suitDark);
      dev.position.set(0, this.foreLen * 0.62, 0.052);
      fore.add(dev);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.07), this.screenMat);
      screen.position.set(0, this.foreLen * 0.62, 0.068);
      fore.add(screen);
    }

    // Hand (local frame: handle runs along +Y through origin, back of hand toward +X*side).
    const palm = new THREE.Mesh(new RoundedBoxGeometry(0.04, 0.1, 0.085, 3, 0.016), glove);
    palm.position.set(0.04 * side, 0, 0.012);
    hand.add(palm);
    const knuckle = new THREE.Mesh(new RoundedBoxGeometry(0.018, 0.085, 0.04, 2, 0.007), pad);
    knuckle.position.set(0.058 * side, 0.002, -0.02);
    hand.add(knuckle);
    for (let i = 0; i < 4; i++) {
      const arc = 3.6 - i * 0.12;
      const f = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0115 - i * 0.0007, 8, 12, arc), glove);
      f.rotation.set(Math.PI / 2, 0, side === 1 ? -0.3 : Math.PI + 0.3 - (arc - Math.PI));
      f.position.y = 0.036 - i * 0.024;
      hand.add(f);
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.05, 4, 8), glove);
    thumb.position.set(-0.008 * side, 0.05, 0.032);
    thumb.rotation.set(0.5, 0, 0.9 * side);
    hand.add(thumb);
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.05, 14), glove);
    wrist.position.set(0.045 * side, -0.01, 0.06);
    wrist.rotation.set(Math.PI / 2 - 0.3, 0, 0);
    hand.add(wrist);

    return {
      shoulder: new THREE.Vector3(0.21 * side, -0.3, 0.16),
      upper,
      fore,
      hand,
      pole: new THREE.Vector3(0.9 * side, -1, 0.35).normalize(),
      side,
    };
  }

  // ---------------- IK ----------------
  private readonly _a = new THREE.Vector3();
  private readonly _b = new THREE.Vector3();
  private readonly _c = new THREE.Vector3();
  private readonly _q = new THREE.Quaternion();
  private readonly _gripQ = new THREE.Quaternion();

  /** Solve both arms onto the tool's current pose. Call after animating `tool`. */
  solve() {
    this.tool.updateMatrix();
    for (const arm of this.arms) {
      const grip = arm.side === 1 ? TOOL.GRIP_R : TOOL.GRIP_L;
      // Hand pose: on the grip, oriented with the handle; left hand yawed to wrap from the other side.
      const gripPos = this._a.copy(grip).applyMatrix4(this.tool.matrix);
      this._gripQ.copy(this.tool.quaternion);
      if (arm.side === -1) this._gripQ.multiply(this._q.setFromAxisAngle(UP, Math.PI * 0.85));
      else this._gripQ.multiply(this._q.setFromAxisAngle(UP, -0.25));
      arm.hand.position.copy(gripPos);
      arm.hand.quaternion.copy(this._gripQ);

      // Wrist point the forearm should reach (behind the palm).
      const wrist = this._b.set(0.045 * arm.side, -0.01, 0.085).applyQuaternion(this._gripQ).add(gripPos);
      this.solveArm(arm, wrist);
    }
  }

  private solveArm(arm: ArmParts, target: THREE.Vector3) {
    const S = arm.shoulder;
    const a = this.upperLen, b = this.foreLen;
    const toT = this._c.copy(target).sub(S);
    let d = toT.length();
    const dir = toT.clone().divideScalar(d || 1);
    d = Math.min(d, a + b - 1e-4);
    // Law of cosines: angle at shoulder.
    const cosA = THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
    const sinA = Math.sqrt(1 - cosA * cosA);
    // Pole vector orthogonalized against the shoulder→target direction.
    const pole = arm.pole.clone().addScaledVector(dir, -arm.pole.dot(dir)).normalize();
    const elbow = S.clone().addScaledVector(dir, a * cosA).addScaledVector(pole, a * sinA);

    arm.upper.position.copy(S);
    arm.upper.quaternion.setFromUnitVectors(UP, elbow.clone().sub(S).normalize());
    const foreDir = target.clone().sub(elbow);
    const foreLen = foreDir.length();
    arm.fore.position.copy(elbow);
    arm.fore.quaternion.setFromUnitVectors(UP, foreDir.normalize());
    // Stretch slightly if the target is out of reach, so the glove never detaches.
    arm.fore.scale.set(1, Math.max(1, foreLen / b), 1);
  }
}

function HEAD() {
  return TOOL.HEAD_Y;
}
