import * as T from "three";
import { black, gold, type Hull, ice, ochre, steel, white } from "../../campaign/finale/model";
export function yard(h: Hull) {
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24;
    function arc(c: T.ColorRepresentation, r: number, y: number, w: number, d: number, height: number) {
      h.add(new T.BoxGeometry(w, height, d).rotateY(a), c, r * Math.sin(a), y, r * Math.cos(a));
    }
    arc(black, 26, -4, 3.3, 2.04, 1.7);
    arc(i % 4 ? steel : ochre, 26, -3.04, 3.21, 1.93, 0.19);
    arc(white, 27.06, -4, 3.32, 0.2, 1.29);
    arc(i % 6 ? ice : gold, 27.18, -4, 3.28, 0.08, 0.23);
    if (i % 6 === 0) {
      arc(white, 24, -4, 1.55, 5, 1.37);
      arc(steel, 16, -4, 0.78, 16, 0.77);
      arc(gold, 27, -2.88, 1.55, 1, 0.26);
    }
  }
  for (const s of [-1, 1]) {
    const x = s * 11;
    for (const z of [-10, 10]) {
      for (let j = 0; j < 6; j++) {
        h.add(
          new T.CylinderGeometry(1.82, 2.02, 0.48, 12),
          [black, white, steel, ice, steel, white][j]!,
          x,
          5.94 + j * 0.5,
          z,
        );
      }
      h.add(new T.SphereGeometry(1.73, 16, 8).scale(1, 0.49, 1), 0x37668a, x, 8.74, z);
      h.box(ochre, x + s * 2, 7.24, z, 0.43, 3.35, 0.67);
      h.box(gold, x + s * 2, 9, z, 0.29, 0.23, 0.44);
    }
    for (let i = -2; i <= 2; i++) {
      const z = i * 4;
      h.box(black, s * 6, 5.38, z, 2.84, 0.76, 3.94);
      h.box(steel, s * 6, 5.81, z, 2.73, 0.18, 3.87);
      for (let j = -2; j <= 2; j++) h.box(black, s * 6, 5.93, z + j * 0.53, 2.16, 0.11, 0.36);
    }
    for (const z of [-13, 13]) {
      h.box(white, s * 7.1, 5.51, z, 9.22, 0.62, 0.45);
      h.box(ochre, s * 7.1, 5.87, z, 8.81, 0.18, 0.31);
    }
    h.box(black, 6.15 * s, 2, 18.9, 0.72, 4.9, 7.94);
    h.box(steel, 6.15 * s, 4.54, 18.9, 0.91, 0.36, 8.1);
    h.box(ice, 5.77 * s, 3.91, 18.9, 0.07, 0.095, 7.6);
    for (let i = 0; i < 4; i++) {
      const z = 15.7 + i * 2.12;
      h.box(white, 6.15 * s, 2.21, z, 1.15, 5.16, 0.54);
      h.box(ochre, 6.15 * s, 0.74, z, 1.27, 1.64, 0.57);
      h.box(gold, 6.15 * s, 4.93, z, 0.37, 0.27, 0.41);
    }
    for (let i = 0; i < 10; i++) h.box(i % 3 ? ice : gold, 4.26 * s, 0.03, 15.5 + i, 0.19, 0.08, 0.46);
  }
  for (const [i, r] of [5.16, 5.58, 5.93].entries()) {
    h.add(new T.TorusGeometry(r, 0.15, 8, 48).rotateX(0.97).rotateZ(0.23), i === 1 ? ice : white, 0, 8.9, -4);
  }
  for (const s of [-1, 1]) {
    h.box(steel, 3.67 * s, 7.78, -8, 0.77, 5, 0.78);
    h.box(white, 3.67 * s, 11.45, -8, 0.27, 5.1, 0.27);
    h.box(gold, 3.67 * s, 14.1, -8, 0.38, 0.42, 0.38);
  }
}
