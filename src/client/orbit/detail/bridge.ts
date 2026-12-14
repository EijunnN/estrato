import { BoxGeometry } from "three";
import { black, gold, type Hull, ice, ochre, steel, white } from "../../campaign/finale/model";

export function bridge(h: Hull) {
  for (const s of [-1, 1]) {
    const x = s * 1.68;
    h.box(black, x, 2.33, -2.65, 0.17, 2.14, 2.19);
    h.box(steel, x, 3.17, -3.24, 0.23, 0.42, 1.36, -s * 0.33);
    for (let j = 0; j < 7; j++) {
      h.box(steel, x - s * 0.09, 2.12 + j * 0.16, -3.07, 0.045, 0.123, 0.84);
      h.box(j % 3 ? black : ochre, x - s * 0.122, 2.12 + j * 0.16, -3.21, 0.029, 0.076, 0.29);
    }
    h.box(black, s * 0.9, 3.31, -3.35, 1.62, 0.2, 0.85);
    h.box(steel, s * 0.9, 3.21, -3.16, 1.53, 0.09, 0.48);
    for (let i = 0; i < 10; i++) {
      h.box(black, s * (0.25 + i * 0.14), 3.15, -3.21, 0.11, 0.06, 0.39);
      h.box(i % 4 ? steel : ice, s * (0.25 + i * 0.14), 3.11, -3.23, 0.063, 0.03, 0.24);
    }
    h.box(black, s * 0.83, 1.83, -3.06, 1.59, 0.62, 0.39);
    for (let i = 0; i < 3; i++) {
      h.box(steel, s * 0.84, 1.91 - i * 0.16, -2.86, 1.51, 0.13, 0.08);
      for (let j = 0; j < 11; j++) {
        const px = s * (0.19 + j * 0.13);
        h.box(black, px, 1.91 - i * 0.16, -2.8, 0.116, 0.12, 0.057);
        h.box((i + j) % 6 === 0 ? gold : j % 4 === 0 ? ice : steel, px, 1.91 - i * 0.16, -2.75, 0.058, 0.029, 0.06);
      }
    }
    h.box(white, s * 1.43, 1.94, -2.74, 0.09, 0.43, 0.14, -s * 0.28);
    h.box(ochre, s * 1.32, 2.13, -2.74, 0.26, 0.062, 0.15);
    h.add(new BoxGeometry(0.093, 0.1, 1.59).rotateX(0.18), ice, s * 1.22, 3.35, -1.98);
  }
  h.box(steel, 0, 2.16, -3.22, 0.19, 0.54, 0.32);
  for (let j = 0; j < 4; j++) h.box(j % 2 ? ice : gold, 0, 2.08 + 0.084 * j, -3.04, 0.135, 0.031, 0.04);
}
