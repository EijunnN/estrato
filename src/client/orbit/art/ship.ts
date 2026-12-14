import * as T from "three";
import { black, flare, gold, Hull, ice, ochre, steel, white } from "../../campaign/finale/model";
import { airframe, exhaust } from "../detail/airframe";
import { bridge } from "../detail/bridge";
import { alloy, fairing, gantry } from "./finish";
import { Screen } from "./instruments";
export function aurora() {
  const h = new Hull(),
    root = new T.Group();
  const skin = 0xbecfdb;
  for (const sign of [-1, 1]) {
    const x = sign * 2.6;
    h.box(steel, x, 1.3, 1, 2.4, 0.52, 6, sign * 0.13);
    h.box(white, x, 1.62, 1, 2.35, 0.19, 5.99, sign * 0.13);
    h.box(ochre, x, 1.78, 1, 0.46, 0.12, 5.61, sign * 0.13);
    h.box(black, x, 2, 3, 0.22, 2.3, 1.8, -sign * 0.32);
    h.box(ice, x + sign * 0.26, 3, 3, 0.32, 0.12, 1.6);
    for (const z of [-1.7, 2.7]) {
      const px = sign * 3.5;
      for (const [i, c] of [black, ice, steel, skin, ochre, black].entries())
        h.add(new T.CylinderGeometry(0.84, 0.88, 0.26, 16), c, px, 1 + i * 0.24, z);
      h.add(new T.CylinderGeometry(0.34, 0.7, 0.8, 12), ice, px, 0.65, z);
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        h.box(steel, px + Math.cos(a) * 0.79, 1.84, z + Math.sin(a) * 0.79, 0.15, 0.52, 0.14);
      }
      h.box(black, sign * 1.5, 0.34, z, 0.32, 0.85, 0.29, sign * 0.24);
      h.box(steel, sign * 1.58, 0.07, z, 0.76, 0.16, 0.94);
    }
    h.box(white, sign * 1.88, 1.9, 0, 0.23, 1.96, 7.8);
    for (let j = 0; j < 9; j++) h.box(black, sign * 2.03, 2.4, j * 0.68 - 2.4, 0.11, 0.4, 0.47);
    for (const z of [-2, 0.45]) {
      h.box(black, sign * 0.85, 1.66, z, 1, 0.22, 0.91);
      h.box(steel, sign * 0.85, 2.25, z + 0.45, 1, 1.35, 0.2);
      h.box(ochre, sign * 0.85, 2.4, z + 0.32, 0.71, 0.94, 0.13);
    }
  }
  h.box(black, 0, 1.05, 0, 3.74, 0.48, 8.8);
  h.box(skin, 0, 3.51, 0.48, 3.94, 0.28, 7.4);
  h.box(black, 0, 1.64, -3.5, 3.66, 0.66, 0.85);
  h.box(steel, 0, 2, -3.42, 3.55, 0.04, 0.36);
  h.box(steel, 0, 2.35, 1.69, 3.65, 2.3, 0.22);
  h.box(black, 0, 2.24, 3, 3.44, 2, 2.3);
  for (let j = 0; j < 5; j++) h.box(steel, 0, 1.5 + j * 0.35, 4.17, 3.33, 0.22, 0.11);
  h.box(ice, 0, 2.25, 4.26, 3, 0.064, 0.07);

  h.box(white, 0, 3.4, -3.52, 3.79, 0.24, 0.92);
  bridge(h);
  fairing(h);
  airframe(h);
  root.add(alloy(h));
  const door = new T.Mesh(new T.BoxGeometry(2.9, 1.9, 0.11), new T.MeshStandardMaterial({ color: ochre }));
  door.position.set(0, 2.24, 4.3);
  const lines = new Hull();
  for (const x of [-1, 1]) {
    lines.box(black, x * 1.27, 0, 0.08, 0.16, 1.81, 0.07);
    lines.box(ice, x * 0.98, 0.64, 0.08, 0.48, 0.052, 0.08);
    lines.box(steel, x * 0.57, -0.05, 0.08, 1.07, 0.96, 0.08);
    lines.box(ochre, x * 0.57, -0.05, 0.14, 0.88, 0.78, 0.08);
    lines.box(black, x * 0.57, -0.05, 0.22, 0.8, 0.11, 0.06);
  }
  door.add(lines.mesh());
  root.add(door);
  const engines = [];
  for (const x of [-3.5, 3.5])
    for (const z of [-1.7, 2.7]) {
      const f = flare(ice);
      f.position.set(x, 0.4, z);
      root.add(f);
      engines.push(f);
    }
  const screens = [new Screen(), new Screen()];
  screens.forEach(({ mesh }, j) => {
    mesh.position.set(j ? 0.86 : -0.86, 2.24, -3.28);
    mesh.scale.setScalar(0.45);
    root.add(mesh);
  });
  const plume = exhaust();
  plume.visible = false;
  root.add(plume);
  return { root, door, engines, screens, plume };
}
export function launchpad() {
  const b = new Hull(),
    arms = new T.Group();
  b.tube(black, -0.8, 10, 3, 10.6);
  b.tube(steel, 0.73, 10, 0.16);
  b.tube(black, 0.84, 7, 0.1);
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI) / 18;
    b.box(i % 3 ? ice : gold, 8.7 * Math.cos(a), 0.86, 8.7 * Math.sin(a), 0.46, 0.12, 0.46);
  }
  b.box(steel, 7, 7, 0, 2, 14, 2);
  for (let i = 0; i < 8; i++) b.box(white, 7, i * 1.55, 0, 2.32, 0.46, 2.32);
  b.box(white, 7, 13, 0, 4, 2, 4);
  b.box(0x1e4661, 7, 13, 0, 4.15, 1.43, 4.15);
  b.box(ice, 7, 13.71, 0, 4.22, 0.12, 4.22);
  for (const z of [-2, 2]) {
    const h = new Hull();
    h.box(ochre, -2, 0, 0, 4, 0.42, 0.54);
    h.box(black, -3.88, 0, 0, 0.41, 0.99, 0.85);
    h.box(ice, -4.1, 0, 0, 0.06, 0.47, 0.55);
    const arm = h.mesh();
    arm.position.set(7, 5, z);
    arms.add(arm);
    for (let j = 0; j < 6; j++)
      b.add(new T.CylinderGeometry(1, 1, 0.84, 16), j % 2 ? white : steel, -7, 1.3 + j * 0.84, z);
    b.box(ice, -7, 3, z + 1, 0.16, 4, 0.1);
  }
  gantry(b);
  const pad = alloy(b);
  pad.add(arms);
  return { pad, arms };
}
