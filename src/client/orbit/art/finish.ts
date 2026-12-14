import * as T from "three";
import { black, gold, type Hull, ice, ochre, steel, white } from "../../campaign/finale/model";

// Keep HDR navigation strips luminous even on the dark side of the hull.
export function alloy(h: Hull) {
  const baked = h.mesh();
  baked.material.dispose();
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.36 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 panelPos;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\npanelPos=position;");
    shader.fragmentShader = `varying vec3 panelPos;\n${shader.fragmentShader}`;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
vec3 worldNormal=inverseTransformDirection(normalize(vNormal),viewMatrix);
float rim=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.);
float metallic=1.-step(1.2,max(vColor.r,vColor.g));
float grain=fract(sin(dot(floor(panelPos*230.),vec3(3.1,12.71,5.3)))*43758.);
float up=worldNormal.y*.5+.5;
vec3 reflection=mix(vec3(.02,.045,.08),vec3(.22,.37,.57),up);
float specLine=pow(max(0.,1.-abs(reflect(-normalize(vViewPosition),normalize(vNormal)).y-.25)),9.);
diffuseColor.rgb*=.93+.09*grain;
totalEmissiveRadiance+=vColor.rgb*(.085+1.-metallic)+metallic*(rim*reflection*.52+specLine*reflection*.19);`,
    );
  };
  return new T.Mesh(baked.geometry, m);
}
export function fairing(h: Hull) {
  for (const s of [-1, 1]) {
    const x = s * 1.14;
    for (const [i, c] of [black, steel, white, black, ice].entries())
      h.add(
        new T.CylinderGeometry(0.52 - i * 0.055, 0.54 - i * 0.055, 0.14, 20).rotateX(Math.PI / 2),
        c,
        s * 2.5,
        1.59,
        3.97 + i * 0.11,
      );
    for (let j = 0; j < 6; j++) {
      h.box(steel, x, 3.68, 2.93 - 0.34 * j, 1.21, 0.12, 0.24);
      h.box(black, x, 3.74, 2.93 - 0.34 * j, 1, 0.04, 0.12);
    }
    h.box(black, x, 3.68, -1.25, 1.37, 0.12, 2.76);
    h.box(ochre, x, 3.75, -1.25, 0.25, 0.05, 2.72);
    h.box(ice, x, 3.76, -2.5, 1.3, 0.07, 0.06);
    h.add(new T.BoxGeometry(1.81, 0.64, 2.32).rotateX(-0.22), white, s * 0.91, 1.35, -4.35);
    h.box(black, s * 1.48, 1.14, -5.41, 0.54, 0.3, 0.21);
    h.box(ice, s * 1.48, 1.14, -5.53, 0.41, 0.15, 0.09);
    h.add(new T.BoxGeometry(0.16, 1.82, 0.2).rotateX(0.38), steel, s * 1.76, 2.67, -3.99);
    for (let j = 0; j < 6; j++)
      h.box(j % 2 ? ice : gold, s * (0.52 + j * 0.13), 2.18, -3.63, 0.1, 0.043 + 0.18 * Math.sin(j) ** 2, 0.014);
  }
  h.box(steel, 0, 3.69, 0.22, 0.54, 0.21, 6.77);
  h.box(ice, 0, 3.81, 0.22, 0.08, 0.05, 6.68);
}
export function gantry(h: Hull) {
  for (const s of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      h.box(ochre, 7, 1.98 + j * 2.23, s * 1.2, 0.15, 2.96, 0.16, j % 2 ? 0.74 : -0.74);
      h.box(black, 7 + s * 1.24, 1.98 + j * 2.23, 0, 0.19, 2.24, 1.78);
      h.box(ice, 7 + s * 1.36, 1.98 + j * 2.23, 0, 0.07, 1.74, 0.09);
    }
    h.box(steel, 7 + s * 1.47, 15, 0, 0.12, 3, 0.13);
    h.box(gold, 7 + s * 1.47, 16.5, 0, 0.2, 0.29, 0.21);
    h.box(ochre, -7, 1.26, s * 4.34, 0.34, 0.42, 3.57);
    for (let j = 0; j < 6; j++) h.box(black, -7, 1.26, s * (3.02 + j * 0.54), 0.51, 0.54, 0.14);
  }
  for (let j = 0; j < 40; j++) {
    const a = (j * Math.PI) / 20;
    h.add(
      new T.BoxGeometry(1.44, 0.16, 0.72).rotateY(-a),
      j % 4 ? steel : ochre,
      Math.cos(a) * 9.56,
      0.87,
      Math.sin(a) * 9.56,
    );
  }
}
export function deck(h: Hull) {
  for (const s of [-1, 1]) {
    for (const z of [-12, -6, 0, 6, 12]) {
      h.box(steel, s * 12, 5.48, z, 5.77, 0.46, 5.76);
      for (let j = -2; j <= 2; j++) h.box(black, s * 12 + j, 5.71, z, 0.64, 0.13, 4.68);
      h.box(ice, s * 14.82, 5.64, z, 0.12, 0.18, 4.22);
    }
    for (let j = -2; j <= 2; j++) {
      h.box(steel, s * 8.5, 4.78, j * 6, 0.88, 0.49, 5.74);
      h.box(ochre, s * 8.5, 4.49, j * 6, 0.57, 0.08, 5.7);
    }
    h.box(white, s * 7, 6, 0, 0.31, 4, 0.34);
    h.box(gold, s * 7, 8, 0, 0.35, 0.42, 0.39);
  }
  for (let j = 0; j < 3; j++) h.tube(j === 1 ? ice : steel, 5.6 + j * 0.25, 4.5 - j * 0.3, 0.22);
  h.add(new T.SphereGeometry(3.94, 24, 12, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.5, 1), 0x297fa4, 0, 6.22, 0);
  h.box(black, 0, -0.4, 20, 11, 0.72, 10);
  for (const s of [-1, 1]) {
    h.box(white, s * 5, 0, 20, 0.92, 0.16, 10);
    h.box(ice, s * 5, 0.11, 20, 0.21, 0.08, 9.68);
  }
}
