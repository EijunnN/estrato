import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { RigMaterials } from "./rigMaterials";

/** Local layout of the mining pick (handle along +Y, spike toward -Z). */
export const TOOL = {
  GRIP_R: new THREE.Vector3(0, 0.09, 0),
  GRIP_L: new THREE.Vector3(0, 0.37, 0),
  HEAD_Y: 0.64,
  /** Point used for hit effects (spike tip). */
  TIP: new THREE.Vector3(0, 0.62, -0.26),
};

/** Build the mining pick into `t` (handle along +Y, spike toward -Z). */
export function buildTool(t: THREE.Group, m: RigMaterials) {
  const H = TOOL.HEAD_Y;
  const add = (g: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    t.add(mesh);
  };
  // Handle + grip wrap + pommel.
  add(new THREE.CylinderGeometry(0.017, 0.019, 0.7, 12), m.composite, 0, 0.33, 0);
  add(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 12), m.rubber, 0, 0.1, 0);
  for (let i = 0; i < 6; i++)
    add(new THREE.TorusGeometry(0.022, 0.0035, 6, 16), m.rubber, 0, 0.02 + i * 0.033, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.026, 0.02, 0.035, 12), m.darkMetal, 0, -0.01, 0);
  add(new THREE.CylinderGeometry(0.021, 0.021, 0.16, 12), m.rubber, 0, 0.37, 0);
  // Collar and head block.
  add(new THREE.CylinderGeometry(0.026, 0.024, 0.06, 12), m.darkMetal, 0, 0.58, 0);
  add(new RoundedBoxGeometry(0.06, 0.085, 0.11, 2, 0.01), m.darkMetal, 0, H, 0);
  // Spike (forward, slightly curved down: two tapered segments).
  add(new THREE.CylinderGeometry(0.022, 0.03, 0.12, 8), m.metal, 0, H + 0.004, -0.11, -Math.PI / 2 - 0.08);
  add(new THREE.ConeGeometry(0.022, 0.13, 8), m.metal, 0, H - 0.01, -0.225, -Math.PI / 2 - 0.22);
  // Hammer face (back).
  add(new THREE.CylinderGeometry(0.034, 0.03, 0.08, 14), m.metal, 0, H, 0.09, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 14), m.darkMetal, 0, H, 0.134, Math.PI / 2);
  // Glowing accent strips on both sides of the head.
  add(new THREE.BoxGeometry(0.004, 0.012, 0.075), m.accent, 0.031, H + 0.018, 0);
  add(new THREE.BoxGeometry(0.004, 0.012, 0.075), m.accent, -0.031, H + 0.018, 0);
  // Bolts.
  for (const s of [1, -1])
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 8), m.metal, 0.031 * s, H - 0.02, 0.02, 0, 0, Math.PI / 2);
}
