import * as T from "three";
import { Kit } from "../freight/kit";
import { titan } from "../freight/titan";

const shell = 0xdde8ec,
  shadow = 0x172734,
  brass = 0xff9522,
  ice = 0x55efff,
  steel = 0x617887;
const sides = [-1, 1];
const cylinder = (r: number, h: number) => new T.CylinderGeometry(r, r, h, 32);
export function tanker() {
  return titan((k) => {
    const drum = (r: number, d: number, z: number, c: number) =>
      k.part(cylinder(r, d).rotateX(Math.PI / 2), 0, 2.52, z, c);
    drum(1.11, 4.52, -1.62, shell);
    for (const z of [-3.89, -3.6, -2.36, -0.95, 0.36, 0.62]) drum(1.16, 0.116, z, steel);
    drum(0.98, 0.15, -3.97, shadow);
    drum(0.72, 0.18, -4, brass);
    drum(0.52, 0.19, -4.05, steel);
    for (const s of sides) {
      k.box(1.13 * s, 2.54, -1.62, 0.08, 0.42, 4.4, 0x087197);
      k.box(1.18 * s, 2.57, -1.62, 0.04, 0.05, 4.1, ice, true);
      for (let i = 0; i < 8; i++) k.box(s * 1.22, 2.54, -3.33 + i * 0.17, 0.043, 0.31, 0.06, shell, false, -0.32);
      for (const y of [1.71, 1.9]) k.box(s * 1.12, y, -1.6, 0.15, 0.13, 4.4, brass);
      k.box(s * 0.36, 2.47, -4.2, 0.06, 2.15, 0.08, shadow);
    }
    for (let i = 0; i < 7; i++) k.box(0, 1.61 + i * 0.3, -4.22, 0.74, 0.05, 0.06, shell);
    for (const z of [-2.7, -0.8]) {
      k.part(cylinder(0.41, 0.19), 0, 3.65, z, shadow);
      k.part(cylinder(0.35, 0.07), 0, 3.78, z, brass);
    }
  });
}
function blades() {
  const k = new Kit();
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9;
    k.part(
      new T.BoxGeometry(0.24, 0.062, 1.09).rotateZ(0.33).rotateY(a),
      0.73 * Math.sin(a),
      0,
      0.73 * Math.cos(a),
      steel,
    );
  }
  k.part(cylinder(0.32, 0.33), 0, 0, 0, shell);
  k.part(cylinder(0.18, 0.37), 0, 0, 0, ice, true);
  const fan = k.mesh();
  fan.name = "fan";
  return fan;
}
export function aircraft(mine: boolean) {
  const k = new Kit(),
    paint = mine ? 0xf9aa19 : 0x1591a4;
  k.box(0, 2, 0, 2.76, 1.13, 8, shadow, false, 0, 0.26);
  k.box(0, 2.35, 0.2, 2.61, 0.71, 7.63, shell, false, 0, 0.24);
  k.box(0, 1.96, 3.52, 2.52, 1.66, 2.4, paint, false, 0.18, 0.36);
  k.box(0, 2.29, 4.01, 2.38, 0.81, 1.81, 0x102e45, false, 0.35, 0.25);
  for (const s of sides) {
    k.box(s * 0.82, 1.55, 4.75, 0.71, 0.12, 0.08, ice, true, 0.22);
    k.box(s * 1.14, 3, -3.18, 0.19, 2.46, 1.62, paint, false, -0.45, 0.07);
    k.box(s * 1.14, 4.12, -3.71, 0.22, 0.115, 1.37, s > 0 ? 0x27ec92 : 0xff4333, true);
    for (let j = 0; j < 10; j++) k.box(s * 1.33, 2.21, -1.75 + j * 0.26, 0.09, 0.39, 0.11, steel, false, -0.43);
    for (const z of [-2.36, 2.15]) {
      k.box(s * 2.08, 1.98, z, 2.35, 0.47, 1.19, paint, false, 0, 0.13);
      const x = 3.76 * s;
      for (const [r, y, c] of [
        [1.52, 1.97, shadow],
        [1.49, 2.21, paint],
        [1.46, 1.72, shell],
        [1.43, 1.56, ice],
      ] as const)
        k.part(new T.TorusGeometry(r, c === ice ? 0.055 : 0.15, 8, 36).rotateX(Math.PI / 2), x, y, z, c, c === ice);
      for (const i of sides) k.box(x + i * 1.54, 1.96, z, 0.23, 0.69, 0.65, steel, false, 0, 0.08);
      k.box(s * 1.37, 0.72, z, 0.19, 1.91, 0.29, steel, false, 0.22);
      k.box(s * 1.37, -0.19, z, 0.38, 0.16, 1.37, shadow, false, 0, 0.06);
    }
  }
  if (!mine) {
    k.box(0, 0.76, -0.66, 2.35, 1.52, 5.63, paint, false, 0, 0.13);
    for (let j = 0; j < 15; j++)
      for (const s of sides) k.box(s * 1.18, 0.73, -3.21 + j * 0.36, 0.08, 1.38, 0.08, shadow);
    for (const z of [-3.35, -1.9, 0.45, 2]) for (const s of sides) k.box(s * 1.26, 0.75, z, 0.14, 1.68, 0.22, brass);
  } else {
    k.part(cylinder(1.28, 0.76), 0, 0.98, 0, paint);
    for (const z of [-2.8, 2.8]) k.box(0, 0.72, z, 2.1, 1.25, 1.22, steel, false, 0, 0.18);
  }
  const g = k.mesh(),
    fan = blades();
  for (const x of [-3.76, 3.76])
    for (const z of [-2.36, 2.15]) {
      const rotor = fan.clone();
      rotor.position.set(x, 2, z);
      g.add(rotor);
    }
  if (mine) {
    const drill = new Kit();
    drill.part(new T.ConeGeometry(0.91, 2.6, 18).rotateX(Math.PI), 0, -0.55, 0, steel);
    for (let i = 0; i < 8; i++)
      drill.part(cylinder(0.87 - i * 0.09, 0.14).rotateZ(0.14), 0, 0.46 - i * 0.28, 0, i % 2 ? shadow : paint);
    const bit = drill.mesh();
    bit.name = "auger";
    g.add(bit);
  }
  return g;
}
