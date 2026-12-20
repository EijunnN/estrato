import * as T from "three";
import { Kit } from "./kit";

const amber = 0xffaa0c,
  dark = 0x202129,
  steel = 0x73747b,
  ivory = 0xeee0ca,
  blue = 0x48edff,
  glass = 0x0d3342;
const sides = [-1, 1],
  axles = [-3.08, -1.35, 2.16];

// Chamfered armour with a constant cross-section, also used for the four cargo hoops.
function armour(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, r: number, c: number) {
  const a = w / 2,
    b = h / 2;
  const shape = new T.Shape();
  shape.moveTo(-a + r, -b);
  shape.lineTo(a - r, -b);
  shape.lineTo(a, -b + r);
  shape.lineTo(a, b - r);
  shape.lineTo(a - r, b);
  shape.lineTo(-a + r, b);
  shape.lineTo(-a, b - r);
  shape.lineTo(-a, -b + r);
  shape.closePath();
  k.part(new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }), x, y, z - d / 2, c);
}
function pod(k: Kit) {
  armour(k, 0, 2.53, -1.56, 2.81, 1.98, 4.76, 0.29, dark);
  armour(k, 0, 2.53, -1.56, 2.9, 1.92, 4.64, 0.26, 0x44454e);
  for (const z of [-3.61, -2.24, -0.87, 0.5]) {
    armour(k, 0, 2.53, z, 3.04, 2.12, 0.25, 0.35, amber);
    for (const s of sides) {
      k.box(1.524 * s, 2.75, z, 0.02, 0.31, 0.087, dark);
      for (const y of [2.05, 3.08]) k.box(1.525 * s, y, z, 0.025, 0.059, 0.069, dark);
      k.box(0.9 * s, 3.596, z, 0.26, 0.02, 0.11, dark);
    }
  }
  for (const z of [-2.925, -1.555, -0.185]) {
    k.box(0, 3.5, z, 1.96, 0.06, 1.08, steel);
    for (const s of sides) {
      k.box(1.457 * s, 2.61, z, 0.06, 0.69, 0.97, dark, false, 0, 0.03);
      for (let i = 0; i < 5; i++)
        k.part(new T.BoxGeometry(0.091, 0.039, 0.85).rotateZ(-s * 0.27), 1.48 * s, 2.39 + i * 0.112, z, steel);
      k.box(1.46 * s, 1.99, z, 0.061, 0.23, 1.08, 0x60606a);
      k.box(1.5 * s, 1.99, z, 0.064, 0.21, 0.23, dark);
      k.box(1.537 * s, 1.99, z, 0.02, 0.105, 0.054, blue, true);
    }
  }
  for (const s of sides) {
    armour(k, 0.665 * s, 2.51, -3.96, 1.27, 1.65, 0.096, 0.18, 0x50515b);
    k.box(s * 0.17, 2.51, -4.035, 0.069, 1.56, 0.075, steel);
    for (const y of [1.99, 3.02]) k.box(1.19 * s, y, -4.03, 0.32, 0.11, 0.08, dark);
    for (const y of [1.61, 3.24]) k.box(s * 1.14, y, -3.994, 0.22, 0.11, 0.095, 0xff1524, true);
  }
}
function cab(k: Kit) {
  armour(k, 0, 1.53, 2.93, 2.87, 1.05, 2.07, 0.2, amber);
  k.box(0, 2.5, 2.86, 2.78, 1.14, 1.96, glass, false, -0.16, 0.145);
  k.box(0, 2.49, 3.85, 0.13, 1.12, 0.12, dark, false, -0.16);
  armour(k, 0, 3.1, 2.87, 2.96, 0.25, 2.14, 0.093, ivory);
  armour(k, 0, 3.32, 2.94, 0.76, 0.22, 0.68, 0.09, dark);
  armour(k, 0, 3.45, 2.94, 0.79, 0.07, 0.69, 0.03, ivory);
  k.part(new T.CylinderGeometry(0.065, 0.065, 0.044, 12).rotateX(Math.PI / 2), 0, 3.32, 3.29, blue, true);
  armour(k, 0, 1.54, 4, 1.23, 0.57, 0.13, 0.1, dark);
  for (let i = 0; i < 4; i++) k.box(0, 1.36 + i * 0.125, 4.085, 1.08, 0.031, 0.072, steel);
  armour(k, 0, 0.88, 3.95, 3, 0.54, 0.39, 0.115, 0x515158);
  armour(k, 0, 0.88, 4.15, 1.02, 0.29, 0.056, 0.06, dark);
  for (const s of sides) {
    k.box(s * 0.76, 3.257, 2.4, 0.15, 0.13, 0.17, dark);
    k.box(s * 0.76, 3.5, 2.4, 0.021, 0.47, 0.021, steel);
    k.box(s * 1.417, 2.94, 2.873, 0.07, 0.092, 1.58, dark);
    k.box(s * 1.421, 2.052, 2.887, 0.07, 0.085, 1.61, dark);
    k.box(s * 1.445, 2.474, 2.24, 0.04, 0.86, 0.075, dark);
    k.box(s * 1.476, 2.497, 1.876, 0.05, 0.53, 0.051, amber);
    for (const y of [2.246, 2.748]) k.box(s * 1.476, y, 1.983, 0.05, 0.05, 0.26, amber);
    k.box(s * 1.472, 1.584, 3.14, 0.056, 0.76, 0.048, amber);
    k.box(s * 1.54, 2.039, 3.357, 0.21, 0.062, 0.054, steel);
    k.box(s * 1.62, 2.13, 3.36, 0.052, 0.203, 0.052, steel);
    k.box(s * 0.664, 2.044, 3.936, 1.17, 0.094, 0.136, dark);
    k.part(new T.BoxGeometry(0.61, 0.034, 0.044).rotateZ(-s * 0.22), s * 0.438, 2.14, 3.934, dark);
    armour(k, s * 0.73, 0.884, 4.16, 0.332, 0.236, 0.065, 0.044, dark);
    armour(k, s * 1.02, 1.57, 4, 0.667, 0.375, 0.148, 0.078, dark);
    for (const x of [0.88, 1.14]) armourLamp(k, x * s);
    k.box(s * 1.05, 1.23, 4, 0.29, 0.074, 0.07, 0xff6001, true);
    k.box(s * 1.06, 3.1, 3.95, 0.53, 0.105, 0.045, dark);
    k.box(s * 1.06, 3.1, 3.982, 0.43, 0.056, 0.032, ivory, true);
    k.part(new T.TorusGeometry(0.098, 0.027, 6, 12), s * 0.72, 0.74, 4.184, amber);
    k.box(s * 1.22, 0.93, 4.15, 0.22, 0.082, 0.052, ivory, true);
    k.box(s * 1.352, 2.48, 3.657, 0.118, 1.05, 0.14, dark, false, -0.16);
    k.box(s * 1.39, 2.52, 2.09, 0.12, 1.1, 0.19, amber);
    k.box(s * 1.48, 2.58, 3.36, 0.41, 0.048, 0.06, steel);
    k.box(s * 1.62, 2.45, 3.36, 0.15, 0.46, 0.24, dark, false, 0, 0.05);
    k.box(s * 1.454, 1.89, 2.31, 0.064, 0.065, 0.25, dark);
    k.part(new T.CylinderGeometry(0.08, 0.095, 0.113, 10), s * 1.17, 3.294, 3.26, 0xff7803, true);
    for (const y of [0.39, 0.63, 0.87, 1.11]) k.box(s * 1.45, y, 3.44, 0.36, 0.043, 0.66, steel);
    for (const z of [3.15, 3.73]) k.box(s * 1.42, 0.746, z, 0.08, 0.763, 0.06, dark);
  }
}
function armourLamp(k: Kit, x: number) {
  k.box(x, 1.57, 4.08, 0.183, 0.16, 0.07, blue, true, 0, 0.03);
}
function chassis(k: Kit) {
  k.box(0, 0.964, 0, 2.52, 0.62, 7.88, dark);
  for (const s of sides) {
    for (const z of axles) {
      k.box(s * 1.379, 1.532, z, 0.6, 0.072, 1.033, dark);
      for (const end of sides) k.box(s * 1.69, 1.62, z + end * 0.41, 0.025, 0.048, 0.048, steel);
      k.box(s * 1.374, 1.622, z, 0.63, 0.162, 1.05, amber);
      for (const end of sides) {
        k.box(s * 1.374, 1.39, z + end * 0.694, 0.63, 0.15, 0.574, amber, false, end * 0.91);
      }
    }
    for (const z of [-0.024, 0.77]) {
      k.box(s * 1.29, 0.993, z, 0.557, 0.77, 0.71, steel, false, 0, 0.062);
      k.box(s * 1.58, 1.026, z, 0.04, 0.48, 0.54, dark);
      for (let i = 0; i < 5; i++) k.box(s * 1.61, 0.876 + i * 0.075, z, 0.046, 0.026, 0.495, 0x53545c);
      k.box(s * 1.56, 0.674, z, 0.075, 0.04, 0.28, blue, true);
    }
    k.box(s * 1.35, 1.458, 0.358, 0.055, 0.05, 1.684, amber);
    for (const z of [-0.445, 0.383, 1.184]) k.box(s * 1.35, 1.358, z, 0.055, 0.226, 0.051, amber);
    k.box(s * 1.26, 2.47, 1.36, 0.41, 1.48, 0.65, steel, false, 0, 0.059);
    for (let i = 0; i < 12; i++) k.box(s * 1.47, 2.116 + i * 0.068, 1.36, 0.026, 0.042, 0.41, dark);
    k.box(s * 1.26, 3.39, 1.36, 0.32, 0.56, 0.45, dark, false, 0, 0.049);
    k.box(s * 1.26, 3.65, 1.36, 0.36, 0.076, 0.49, steel, false, -0.19);
    k.box(s * 1.26, 3.687, 1.36, 0.264, 0.04, 0.35, dark, false, -0.19);
    k.box(s * 1.26, 3.239, 1.36, 0.331, 0.056, 0.452, blue, true);
    for (const z of [0.82, 0.911, 1.002]) k.box(s * 1.336, 1.995, z, 0.046, 0.621, 0.062, steel);
  }
}
function wheels() {
  const k = new Kit();
  for (const s of sides) {
    for (const [x, r, d, c] of [
      [1.32, 0.704, 0.553, 0x17171c],
      [1.6, 0.48, 0.066, ivory],
      [1.64, 0.373, 0.068, dark],
      [1.69, 0.258, 0.081, 0x94662b],
      [1.75, 0.147, 0.05, 0xc38931],
    ] as const)
      k.part(new T.CylinderGeometry(r, r, d, 24).rotateZ(Math.PI / 2), x * s, 0, 0, c);
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 9;
      for (const j of sides)
        k.box(
          s * 1.32 + j * 0.145,
          0.723 * Math.cos(a + j * 0.033),
          0.723 * Math.sin(a + j * 0.033),
          0.283,
          0.078,
          0.164,
          0x29292e,
          false,
          a,
        );
      if (i % 2 === 0) k.box(1.69 * s, 0.309 * Math.cos(a), 0.309 * Math.sin(a), 0.065, 0.068, 0.068, steel, false, a);
    }
  }
  const axle = k.mesh();
  axle.name = "axle";
  return axle;
}
export function titan(payload = pod) {
  const k = new Kit();
  chassis(k);
  cab(k);
  payload(k);
  const group = k.mesh(),
    axle = wheels();
  for (const z of axles) {
    const pair = axle.clone();
    pair.position.set(0, 0.76, z);
    group.add(pair);
  }
  return group;
}
