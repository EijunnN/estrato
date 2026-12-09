import * as THREE from "three";
import { createSuitMaterial } from "../character/suitMaterial";
import { machineGeometry } from "../machines/machineLibrary";

/** The drone flies this much larger than modeled (drone_model.py), so it reads well up at cruise height. */
export const DRONE_SCALE = 1.6;
/** drone_model.py ROTORS: the rotor hubs (model space). */
const ROTORS: ReadonlyArray<readonly [number, number, number]> = [
  [-0.68, 0.76, -0.68],
  [-0.68, 0.76, 0.68],
  [0.68, 0.76, -0.68],
  [0.68, 0.76, 0.68],
];
/** drone_model.py lights(): red on the left, green on the right, the white strobe at the tail (model space). */
const HALOS: ReadonlyArray<readonly [number, number, number, string]> = [
  [0.99, 0.71, 0.99, "#ff3a30"],
  [0.99, 0.71, -0.99, "#ff3a30"],
  [-0.99, 0.71, 0.99, "#3dff6a"],
  [-0.99, 0.71, -0.99, "#3dff6a"],
  [0, 0.62, -0.45, "#ffffff"],
];
let material: THREE.MeshStandardMaterial | null = null;
let glow: THREE.CanvasTexture | null = null;

/** A soft round glow (additive sprites over the lights, so they carry at night). */
function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.25, "rgba(255,255,255,0.55)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(c);
}

/**
 * One cargo drone: body, four ducted rotors (spinning with `spin`, alternate ones the other way), the cargo pod
 * under its belly (shown while it carries something) and its navigation lights, whose strobe blinks.
 */
export class DroneView {
  readonly group = new THREE.Group();
  private readonly rotors: THREE.Mesh[] = [];
  private readonly pod: THREE.Mesh;
  private readonly lights: THREE.Mesh;
  private readonly halos: THREE.Sprite[] = [];
  private turn = 0;
  private time = Math.random() * 10;

  constructor() {
    material ??= createSuitMaterial(0, false);
    const mesh = (name: Parameters<typeof machineGeometry>[0]) => {
      const m = new THREE.Mesh(machineGeometry(name), material ?? undefined);
      m.castShadow = true;
      this.group.add(m);
      return m;
    };
    mesh("drone_body");
    this.pod = mesh("drone_pod");
    this.lights = mesh("drone_lights");
    this.lights.castShadow = false;
    for (const [x, y, z] of ROTORS) {
      const r = mesh("drone_rotor");
      r.position.set(x, y, z);
      r.rotation.y = x * z * 3; // not all blades lined up at rest
      this.rotors.push(r);
    }
    glow ??= glowTexture();
    for (const [x, y, z, color] of HALOS) {
      const sm = new THREE.SpriteMaterial({ map: glow, color, blending: THREE.AdditiveBlending, depthWrite: false });
      const s = new THREE.Sprite(sm);
      s.position.set(x, y, z);
      this.group.add(s);
      this.halos.push(s);
    }
    this.group.scale.setScalar(DRONE_SCALE);
  }

  /**
   * `spin`: rotor speed (rad/s); `loaded`: show the pod; `tilt`: nose down (rad) while it cruises; `night` 0..1: how
   * dark it is (the halos grow and brighten).
   */
  update(dt: number, spin: number, loaded: boolean, tilt: number, night: number) {
    this.time += dt;
    this.turn += spin * dt;
    this.rotors.forEach((r, i) => {
      r.rotation.y = (i === 0 || i === 3 ? 1 : -1) * this.turn + i;
    });
    this.pod.visible = loaded;
    this.group.rotation.x = tilt;
    // The lights stay on; while flying they pulse twice a second like a beacon.
    this.lights.visible = spin < 1 || this.time % 1.1 > 0.12;
    const strobe = spin > 1 && this.time % 1.1 < 0.09;
    this.halos.forEach((h, i) => {
      const tail = i === HALOS.length - 1;
      const k = tail ? (strobe ? 1 : 0) : 0.35 + 0.65 * night;
      h.material.opacity = k * (0.25 + 0.75 * night);
      h.scale.setScalar((tail ? 1.6 : 0.7) * (0.6 + 0.6 * night));
    });
  }

  dispose() {
    for (const h of this.halos) h.material.dispose();
  }
}
