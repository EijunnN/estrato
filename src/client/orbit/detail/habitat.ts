import * as T from "three";
import { black, gold, Hull, ice, ochre, steel, white } from "../../campaign/finale/model";
import { alloy } from "../art/finish";
import { walkway } from "./deck";

function gantry() {
  const h = new Hull();
  for (const s of [-1, 1]) {
    for (const z of [-12, -6, 0, 6, 12]) {
      const x = 5.9 * s;
      h.box(black, x, 2.33, z, 0.54, 4.66, 0.81);
      h.box(steel, x, 2.33, z, 0.58, 3.96, 0.65);
      h.box(white, x, 1.93, z, 0.67, 2.85, 0.48);
      h.box(black, x - 0.34 * s, 2.09, z, 0.09, 2.36, 0.31);
      h.box(ice, x - 0.4 * s, 2.21, z, 0.04, 1.83, 0.088);
      for (const y of [0.18, 0.48, 3.47, 3.74]) h.box(y === 0.48 ? ochre : black, x, y, z, 0.86, 0.21, 0.92);
      for (const j of [-1, 1]) {
        h.box(black, x + j * 1.02, 4.04, z, 0.58, 2.77, 0.69, -j * 0.91);
        h.box(white, x + j * 1.02, 4.04, z, 0.37, 2.65, 0.74, -j * 0.91);
        h.box(ochre, x + j * 1.29, 4.42, z, 0.41, 0.32, 0.78, -j * 0.91);
      }
      h.box(steel, 0, 4.82, z, 11.72, 0.31, 0.54);
      h.box(black, 0, 4.59, z, 6, 0.17, 0.51);
      h.box(ice, 0, 4.47, z, 4.83, 0.083, 0.23);
    }
    for (let j = 0; j < 10; j++) {
      const z = -13.5 + j * 3;
      h.box(black, s * 3.76, 4.82, z, 1.4, 0.51, 2.92);
      for (let i = 0; i < 8; i++) h.box(steel, s * 3.76, 4.54, z - 1.12 + i * 0.32, 1.15, 0.062, 0.21);
      h.box(black, s * 2.06, 0.032, z, 0.19, 0.056, 2.96);
      h.box(ice, s * 2.06, 0.065, z, 0.063, 0.01, 2.49);
      h.box(white, s * 1.87, 0.02, z, 0.04, 0.015, 2.87);
      h.box(ochre, s * 2.28, 0.023, z, 0.13, 0.017, 0.36);
    }
    for (let i = 0; i < 3; i++) {
      const pipe = new T.CylinderGeometry(0.085, 0.085, 29.8, 10).rotateX(Math.PI / 2);
      h.add(pipe, i === 0 ? ochre : steel, s * (2.24 + i * 0.24), 4.76, 0);
    }
  }
  return alloy(h);
}
export function habitat(root: T.Group) {
  root.add(walkway(), gantry());
  const h = new Hull();
  for (const s of [-1, 1]) {
    for (const z of [-10, 10]) {
      const x = 10 * s;
      h.box(steel, x, 0.63, z, 5.36, 0.87, 2.27);
      h.box(black, x, 1.06, z, 5.49, 0.16, 2.38);
      h.box(ice, x, 0.25, z, 5.39, 0.047, 2.29);
      for (const j of [-1, 1]) {
        const px = x + 2.43 * j;
        h.box(white, px, 0.67, z, 0.44, 1.29, 2.51);
        h.box(black, px, 1.36, z, 0.38, 0.2, 2.35);
        h.box(ochre, px, 1.49, z, 0.31, 0.08, 1.43);
        h.box(steel, x + 1.44 * j, 1.82, z, 0.17, 1.46, 0.23);
        h.box(black, x + 1.96 * j, 1.67, z, 0.64, 0.97, 0.23);
        for (let n = 0; n < 6; n++) h.box(n === 3 ? gold : ice, x + 1.96 * j, 1.34 + n * 0.12, z, 0.38, 0.031, 0.25);
      }
      for (let j = -6; j <= 6; j++) {
        h.box(black, x + j * 0.32, 1.16, z, 0.29, 0.047, 2.27);
        for (let k = 0; k < 3; k++)
          h.box(
            (j + k) % 4 ? steel : ice,
            x + j * 0.32,
            1.19,
            z + Math.sign(-z) * (0.62 + k * 0.16),
            0.24,
            0.024,
            0.095,
          );
      }
    }
    for (let j = -2; j <= 2; j++) {
      h.box(0x435361, s * 10, 4.97, j * 6, 7.8, 0.14, 5.83);
      h.box(black, s * 10, 4.83, j * 6, 4, 0.18, 1);
      h.box(ice, s * 10, 4.7, j * 6, 3.66, 0.07, 0.57);
    }
  }
  root.add(alloy(h));
}
export function bulkhead(b: Hull) {
  for (const s of [-1, 1]) {
    b.box(black, s * 2.17, 2, 0.4, 0.52, 4, 0.87);
    b.box(white, s * 2.17, 2, 0.85, 0.37, 3.93, 0.17);
    b.box(ochre, s * 2.17, 0.86, 0.97, 0.4, 1.65, 0.14);
    b.box(ice, s * 1.96, 2.46, 0.91, 0.068, 1.94, 0.1);
    b.box(black, s * 1.87, 3.58, 0.66, 0.35, 1.06, 0.72, s * 0.8);
    for (let i = 0; i < 6; i++) {
      b.box(steel, s * (3.45 + i * 1.99), 0.55, 0.4, 1.9, 0.11, 0.61);
      b.box(black, s * (3.45 + i * 1.99), 0.4, 0.59, 1.85, 0.17, 0.41);
      b.box(ice, s * (3.45 + i * 1.99), 0.4, 0.81, 1.15, 0.041, 0.02);
    }
  }
  b.box(black, 0, 4.1, 0.51, 5.57, 0.98, 1.04);
  b.box(gold, 0, 3.61, 1.04, 3.53, 0.046, 0.045);
}
