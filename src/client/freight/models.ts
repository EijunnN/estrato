import * as T from "three";
import { Kit } from "./kit";

export { Kit } from "./kit";
export { titan } from "./titan";

const iron = 0x293345,
  enamel = 0xe6e1d1,
  gold = 0xff9521,
  glass = 0x164257,
  cyan = 0x60f7ff;
export function container() {
  const k = new Kit();
  for (let i = -5; i <= 5; i++) k.box(0, 2.31, i * 0.51, 2.27, 0.07, 0.106, 0x278691);
  k.box(0, 1.42, 0, 2.38, 1.75, 6.12, 0x103f49, false, 0, 0.12);
  for (const side of [-1, 1]) {
    for (let i = -12; i <= 12; i++) k.box(1.2 * side, 1.44, 0.234 * i, 0.09, 1.55, 0.09, 0x1b5b63);
    for (const y of [0.61, 2.3]) k.box(1.25 * side, y, 0, 0.16, 0.17, 6.48, enamel);
    for (const z of [-3.1, -1.55, 0, 1.55, 3.1]) k.box(1.26 * side, 1.48, z, 0.16, 1.74, 0.15, iron);
    for (const z of [-2.32, -0.78, 0.78, 2.32])
      k.box(1.3 * side, 1.45, z, 0.125, 2.18, 0.226, enamel, false, Math.sign(z) * 0.74);
    k.box(1.38 * side, 0.862, 0, 0.08, 0.54, 1.15, gold);
    for (let i = -1; i <= 1; i++) k.box(1.43 * side, 0.862, i * 0.24, 0.03, 0.35, 0.08, iron, false, 0.42);
    for (const x of [-0.92, -0.34, 0.34, 0.92]) k.box(x, 1.48, 3.1 * side, 0.06, 1.67, 0.08, enamel);
    for (const z of [-3.08, -1.55, 1.55, 3.08]) {
      k.box(side * 1.29, 2.286, z, 0.21, 0.272, 0.255, iron, false, 0, 0.032);
      k.box(side * 1.407, 2.286, z, 0.04, 0.119, 0.131, 0x767878);
    }
    for (const d of [-1, 1]) {
      k.box(side * 1.29, 1.43, d * 3.1, 0.145, 1.623, 0.175, enamel);
      k.box(side * 1.355, 1.405, d * 3.243, 0.053, 0.445, 0.054, gold);
      for (const y of [1.207, 1.61]) k.box(side * 1.355, y, d * 3.162, 0.053, 0.054, 0.21, gold);
      k.box(side * 1.365, 0.877, d * 0.662, 0.083, 0.086, 0.128, cyan, true);
      k.box(d * 0.695, 2.08, side * 3.103, 0.403, 0.073, 0.087, cyan, true);
      k.box(d * 0.585, 1.406, side * 3.073, 1.094, 1.543, 0.038, 0x114552);
      k.box(d * 0.231, 1.399, side * 3.138, 0.047, 1.516, 0.066, 0x919599);
      k.box(d * 0.23, 1.01, side * 3.169, 0.302, 0.042, 0.044, enamel);
      for (const y of [0.82, 1.427, 1.954]) k.box(d * 1.065, y, side * 3.114, 0.195, 0.078, 0.084, iron);
    }
    k.box(0, 2.295, side * 3.136, 2.64, 0.148, 0.156, enamel);
    k.box(0, 0.637, side * 3.136, 2.64, 0.135, 0.156, enamel);
  }
  // Local deck offset places couplers 1 m above the rail heads and clears the articulated bogies.
  k.box(0, 0.387, 0, 2.733, 0.298, 6.8, iron);
  for (const s of [-1, 1]) {
    k.box(s * 1.287, 0.048, 0, 0.26, 0.433, 1.688, iron, false, 0, 0.065);
    for (const z of [-0.47, 0.47]) {
      k.box(s * 1.413, 0.054, z, 0.057, 0.328, 0.68, 0x646773);
      for (let j = 0; j < 4; j++) k.box(s * 1.446, -0.032 + j * 0.061, z, 0.05, 0.031, 0.532, 0x191d22);
    }
    k.box(0, 0.3, s * 3.48, 0.31, 0.256, 0.34, iron);
    for (const d of [-1, 1]) {
      k.box(d * 0.928, 0.342, s * 3.471, 0.321, 0.267, 0.218, 0x555962);
      k.box(d * 1.194, 0.47, s * 3.417, 0.197, 0.069, 0.075, 0xff800a, true);
    }
  }
  const car = k.mesh();
  for (const part of car.children) part.position.y = 0.7;
  return car;
}
export function gantry() {
  const k = new Kit();
  for (const x of [-3.6, 3.6]) {
    for (const z of [-5, 5]) {
      k.box(x, 4, z, 0.55, 8, 0.64, iron);
      k.box(x, 7.24, z, 0.681, 1.353, 0.773, gold, false, 0, 0.104);
      for (const d of [-1, 1]) {
        k.box(x + Math.sign(x) * 0.29, 3.84, z + d * 0.134, 0.077, 5.31, 0.089, 0x8c9395);
        k.box(x + Math.sign(x) * 0.303, 4.7, z + d * 0.134, 0.078, 2.75, 0.104, gold);
      }
      k.box(x, 1.346, z, 0.721, 0.346, 0.801, gold);
      for (let i = -1; i <= 1; i++)
        k.box(x + Math.sign(x) * 0.367, 1.346, z + i * 0.226, 0.034, 0.335, 0.106, iron, false, 0.419);
      k.box(x, 7.93, z, 0.69, 0.23, 0.74, iron);
    }
    k.box(x, 7.4, 0, 0.6, 0.62, 12.5, enamel);
  }
  for (const z of [-5, 0, 5]) {
    k.box(0, 7.5, z, 8, 0.84, 0.83, gold);
    for (let i = -5; i <= 5; i++) k.box(i * 0.65, 7.51, z + 0.42, 0.36, 0.52, 0.05, iron);
    k.box(0, 7.05, z, 5.4, 0.08, 0.29, cyan, true);
  }
  for (const x of [-3.6, 3.6]) {
    k.box(x, 8.76, 0, 0.36, 0.22, 12.5, enamel);
    for (let i = 0; i < 10; i++)
      k.box(x, 8.2, (i - 4.5) * 1.21, 0.23, 1.54, 0.18, enamel, false, (i % 2 ? 1 : -1) * 0.88);
    for (const z of [-5, 5]) {
      k.box(x, 0.42, z, 0.92, 0.84, 1.1, enamel, false, 0, 0.08);
      for (let i = 0; i < 4; i++) k.box(x, 3.58 + i * 0.28, z, 0.64, 0.13, 0.72, iron);
      k.box(x, 9.01, z, 0.24, 0.35, 0.24, 0xff5824, true);
    }
  }
  for (const x of [-1.6, 1.6]) {
    k.part(new T.CylinderGeometry(0.6, 0.6, 0.72, 16).rotateZ(Math.PI / 2), x, 8.36, -5, iron);
    for (const z of [-5.47, -4.53]) k.box(x, 7.23, z, 0.075, 2.24, 0.075, enamel);
    k.box(x, 6.32, -5, 0.7, 0.25, 1.5, gold);
  }
  k.box(0, 6.32, -5, 3.4, 0.19, 0.22, gold);
  for (const x of [-3.96, -3.27]) k.box(x, 4, 5.46, 0.075, 8, 0.075, gold);
  for (let i = 0; i < 22; i++) k.box(-3.615, 0.35 + i * 0.35, 5.46, 0.74, 0.067, 0.083, enamel);
  for (const x of [-0.98, 0.98]) k.box(1 + x, 8.35, 1.12, 0.125, 1.21, 0.125, gold);
  for (const z of [-5, 5]) {
    for (let i = -5; i <= 5; i++) k.box(0.637 * i, 8.084, z, 0.066, 0.275, 0.926, iron);
  }
  for (const d of [-1, 1]) {
    k.box(1, 7.798, d * 1.42, 2.91, 0.132, 0.2, iron);
    for (const x of [-0.42, 0.55, 1.5, 2.42]) k.box(x, 8.083, d * 1.42, 0.038, 0.61, 0.038, gold);
    for (const y of [8.073, 8.366]) k.box(1, y, d * 1.42, 2.91, 0.043, 0.043, gold);
    k.box(1 + d * 0.951, 8.35, 0, 0.141, 1.191, 0.125, gold);
    k.box(1 + d * 0.79, 9.146, 0, 0.152, 0.19, 0.152, 0xff7c08, true);
  }
  for (let i = 0; i < 7; i++) k.box(-3.623, 1.32 + i * 0.92, 5.68, 0.74, 0.052, 0.379, gold);
  k.box(1, 7.99, 0, 2.14, 0.33, 2.42, gold);
  k.box(1, 8.79, 1.15, 1.68, 0.073, 0.08, cyan, true);
  k.box(1, 8.35, 0, 2, 1.1, 2.25, glass, false, 0, 0.16);
  k.box(1, 9, 0, 2.3, 0.14, 2.5, enamel);
  return k.mesh();
}
