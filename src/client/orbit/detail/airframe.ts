import * as T from "three";
import { black, gold, type Hull, ice, ochre, steel, white } from "../../campaign/finale/model";

// Swept armour and tapered stabilisers. Hull batches indexed geometries.
function plate(points: number[][], depth: number) {
  const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
  const g = new T.ExtrudeGeometry(shape, { depth, bevelSize: 0.038, bevelThickness: 0.038, bevelSegments: 2 });
  g.setIndex(Array.from({ length: g.attributes.position!.count }, (_, i) => i));
  return g;
}
export function airframe(h: Hull) {
  for (const s of [-1, 1]) {
    function wing(c: T.ColorRepresentation, y: number, thickness: number, points: number[][]) {
      h.add(
        plate(
          points.map(([x, z]) => [s * x!, -z!]),
          thickness,
        ).rotateX(-Math.PI / 2),
        c,
        0,
        y,
        0,
      );
    }
    wing(black, 1.22, 0.28, [
      [1.76, -3.55],
      [5.86, 2.84],
      [5.74, 4.27],
      [1.78, 3.81],
    ]);
    wing(white, 1.52, 0.16, [
      [1.79, -3.38],
      [5.76, 2.88],
      [5.67, 4.06],
      [1.88, 3.56],
    ]);
    wing(ochre, 1.74, 0.05, [
      [2, -2.88],
      [5.65, 2.9],
      [5.54, 3.38],
      [2, -1.97],
    ]);
    wing(steel, 1.77, 0.08, [
      [1.94, -0.44],
      [3.1, 1.56],
      [2.85, 3.61],
      [1.94, 3.48],
    ]);
    wing(white, 2.78, 0.16, [
      [1.74, -3.2],
      [2.32, -1.51],
      [2.41, 2.48],
      [1.97, 3.62],
      [1.77, 3.62],
    ]);
    const fin = (color: T.ColorRepresentation, x: number, w: number, p: number[][]) => {
      const g = plate(p, w)
        .rotateY(-Math.PI / 2)
        .rotateZ(-s * 0.34);
      h.add(g, color, x * s, 1.68, 0);
    };
    const x = s === 1 ? 4.37 : 4.11;
    fin(black, x, 0.26, [
      [0.38, 0],
      [3.32, 2.7],
      [4.34, 2.51],
      [3.97, 0],
    ]);
    fin(white, x + 0.04 * s, 0.32, [
      [0.82, 0.17],
      [3.36, 2.53],
      [4.21, 2.39],
      [3.84, 0.17],
    ]);
    fin(ochre, x + 0.08 * s, 0.39, [
      [2.62, 1.78],
      [3.02, 2.15],
      [4.12, 2.05],
      [4.07, 1.67],
    ]);
    fin(ice, x + 0.115 * s, 0.46, [
      [3.39, 2.52],
      [3.54, 2.61],
      [4.19, 2.47],
      [4.19, 2.38],
    ]);
    for (let j = 0; j < 5; j++) {
      h.box(black, 2.23 * s, 2.06, -1.5 + j * 0.83, 0.53, 1.31, 0.66, -s * 0.18);
      h.box(j === 1 ? ochre : white, 2.26 * s, 2.27, -1.5 + j * 0.83, 0.56, 0.96, 0.59, -s * 0.18);
    }
    for (let i = 0; i < 9; i++) {
      const z = 3.47 + i * 0.171;
      const r = [0.77, 0.72, 0.65, 0.69, 0.61, 0.67, 0.61, 0.66, 0.55][i]!;
      h.add(
        new T.CylinderGeometry(r, r + 0.02, 0.176, 24).rotateX(Math.PI / 2),
        [black, steel, ice, white, ochre, black, steel, black, ice][i]!,
        s * 2.68,
        2.17,
        z,
      );
    }
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI) / 7;
      h.box(steel, 2.68 * s + Math.cos(a) * 0.64, 2.17 + Math.sin(a) * 0.64, 4.68, 0.12, 0.18, 0.54, a);
    }
    h.add(new T.TorusGeometry(0.42, 0.039, 6, 24), white, 2.68 * s, 2.17, 4.96);
    for (const z of [-1.7, 2.7]) {
      h.add(new T.TorusGeometry(0.79, 0.074, 6, 24).rotateX(Math.PI / 2), ice, 3.5 * s, 2.35, z);
      for (let j = 0; j < 12; j++) {
        const a = (Math.PI * j) / 6;
        h.add(
          new T.BoxGeometry(0.13, 0.052, 0.58).rotateY(a + 0.42),
          steel,
          3.5 * s + 0.42 * Math.sin(a),
          2.36,
          z + 0.42 * Math.cos(a),
        );
      }
      h.add(new T.CylinderGeometry(0.17, 0.24, 0.16, 12), ochre, 3.5 * s, 2.41, z);
    }
    h.box(black, s * 5.64, 1.82, 3.44, 0.23, 0.28, 1.22);
    h.box(s === 1 ? ice : gold, s * 5.64, 1.82, 4.08, 0.2, 0.22, 0.12);
  }
}
export function exhaust() {
  const plume = new T.Group();
  for (const sign of [-1, 1]) {
    for (const i of [0, 1]) {
      const geo = new T.CylinderGeometry(0.04, 0.53 + i * 0.14, 1, 32, 1, true);
      geo.translate(0, 0.5, 0);
      geo.rotateX(Math.PI / 2);
      const m = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
        vertexShader: `varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 coord;void main(){float a=pow(1.-coord.y,1.7)*(.84+.16*sin(coord.y*52.));gl_FragColor=vec4(mix(vec3(.12,.85,1.),vec3(.03,.11,.82),coord.y*2.),a*.45);}`,
      });
      const fire = new T.Mesh(geo, m);
      fire.position.set(2.68 * sign, 2.17, 4.97);
      fire.scale.z = i ? 4 : 2;
      plume.add(fire);
    }
  }
  return plume;
}
