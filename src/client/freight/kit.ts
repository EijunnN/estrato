import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const shell = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.43, roughness: 0.36 });
const light = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
export class Kit {
  private groups = [[], []] as [T.BufferGeometry[], T.BufferGeometry[]];
  part(g: T.BufferGeometry, x: number, y: number, z: number, col: number, hot = false) {
    const geo = g.index ? g.toNonIndexed() : g;
    const c = new T.Color(col).multiplyScalar(hot ? 2.7 : 1);
    const rgb = new Float32Array(geo.attributes.position!.count * 3);
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i);
    geo.setAttribute("color", new T.BufferAttribute(rgb, 3));
    this.groups[hot ? 1 : 0].push(geo.translate(x, y, z));
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: number, hot = false, tilt = 0, round = 0) {
    const g = round ? new RoundedBoxGeometry(w, h, d, 1, round) : new T.BoxGeometry(w, h, d);
    this.part(g.rotateX(tilt), x, y, z, col, hot);
  }
  mesh() {
    const group = new T.Group();
    this.groups.forEach((list, i) => {
      if (!list.length) return;
      const m = new T.Mesh(mergeGeometries(list), i ? light : shell);
      m.castShadow = m.receiveShadow = !i;
      group.add(m);
    });
    return group;
  }
}
