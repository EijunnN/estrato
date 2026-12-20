import * as T from "three";
import { Kit } from "./kit";

const iron = 0x30313a,
  enamel = 0xe6daca,
  steel = 0x878d93,
  gold = 0xffa61a;
const head = new T.CylinderGeometry(0.132, 0.132, 0.035, 20).rotateX(Math.PI / 2);
const red = new T.MeshBasicMaterial({ color: new T.Color(4, 0.026, 0.008) });
const green = new T.MeshBasicMaterial({ color: new T.Color(0.035, 3, 0.41) });
let housing: T.Group | undefined;
function shell() {
  const k = new Kit();
  k.box(0, 0.049, 0, 0.79, 0.098, 0.69, steel);
  k.part(new T.CylinderGeometry(0.334, 0.46, 0.39, 4).rotateY(Math.PI / 4), 0, 0.29, 0, enamel);
  k.box(0, 0.268, 0.298, 0.25, 0.052, 0.026, 0x68ecff, true);
  k.box(0, 1.87, 0, 0.242, 2.83, 0.21, iron);
  for (const x of [-0.076, 0.076]) {
    k.box(x, 1.83, 0.117, 0.037, 2.77, 0.044, steel);
    for (const y of [0.7, 1.62, 2.3, 2.87]) k.box(x, y, 0.124, 0.062, 0.07, 0.07, gold);
  }
  for (let i = 0; i < 6; i++) k.box(-0.172, 0.84 + 0.34 * i, 0, 0.14, 0.037, 0.172, gold);
  k.box(0, 1.061, 0.177, 0.316, 0.514, 0.195, gold, false, 0, 0.04);
  k.box(0, 1.857, 0.165, 0.31, 0.267, 0.16, iron);
  k.box(0, 1.889, 0.251, 0.18, 0.03, 0.021, 0x46edff, true);
  k.box(0, 3.654, 0, 0.682, 1.105, 0.398, enamel, false, 0, 0.127);
  k.box(0, 3.654, 0.192, 0.551, 0.964, 0.144, iron, false, 0, 0.071);
  for (const y of [3.434, 3.874]) {
    k.part(new T.CylinderGeometry(0.182, 0.182, 0.093, 20).rotateX(Math.PI / 2), 0, y, 0.289, 0x101419);
    k.box(0, y + 0.171, 0.378, 0.318, 0.041, 0.308, iron, false, 0.13);
    for (const s of [-1, 1]) k.box(0.161 * s, y + 0.101, 0.371, 0.038, 0.16, 0.29, iron, false, 0.22);
  }
  for (const s of [-1, 1]) {
    k.box(s * 0.341, 3.647, 0, 0.057, 0.408, 0.168, gold);
    k.box(s * 0.374, 3.705, 0, 0.018, 0.167, 0.05, 0xff810d, true);
  }
  return k.mesh();
}
export function signal() {
  housing ??= shell();
  const group = housing.clone(),
    lamp = new T.Mesh(head, green);
  lamp.position.z = 0.347;
  group.add(lamp);
  const set = (stop: boolean) => {
    lamp.position.y = stop ? 3.874 : 3.434;
    lamp.material = stop ? red : green;
  };
  set(false);
  return { group, set };
}
