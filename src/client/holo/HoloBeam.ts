import * as THREE from "three";

/**
 * The light cone from the wrist projector to the panel's lower edge: a fan of
 * triangles from one apex, bright at the lens and fading toward the panel, with
 * faint streaks running up it.
 */
export class HoloBeam {
  readonly mesh: THREE.Mesh;
  private readonly pos: THREE.BufferAttribute;
  private readonly material: THREE.ShaderMaterial;
  private static readonly SEGS = 12;

  constructor() {
    const n = HoloBeam.SEGS;
    const geo = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array((n + 2) * 3), 3);
    const t = new Float32Array(n + 2);
    const u = new Float32Array(n + 2);
    const index: number[] = [];
    for (let i = 0; i <= n; i++) {
      t[i + 1] = 1;
      u[i + 1] = i / n;
      if (i < n) index.push(0, i + 1, i + 2);
    }
    geo.setAttribute("position", this.pos);
    geo.setAttribute("aT", new THREE.BufferAttribute(t, 1));
    geo.setAttribute("aU", new THREE.BufferAttribute(u, 1));
    geo.setIndex(index);
    this.material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uOpen: { value: 0 } },
      vertexShader: `
        attribute float aT, aU;
        varying float vT, vU;
        void main() {
          vT = aT; vU = aU;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position.z = gl_Position.z * 0.05 - 0.95 * gl_Position.w;
        }`,
      fragmentShader: `
        uniform float uTime, uOpen;
        varying float vT, vU;
        void main() {
          float u = vU / max(vT, 0.001);
          float edge = smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.92, u);
          float streak = 0.6 + 0.4 * sin(u * 60.0 + uTime * 3.0) * sin(u * 23.0 - uTime * 1.7);
          float fall = mix(1.0, 0.12, vT);
          float run = 0.7 + 0.3 * sin(vT * 40.0 - uTime * 12.0);
          gl_FragColor = vec4(vec3(0.3, 0.85, 1.0) * fall * streak * run * (0.2 + 0.8 * edge) * 0.55 * uOpen, 1.0);
        }`,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 90;
  }

  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();

  /** Apex at the lens, fanning out to the lower edge (`width` wide) of `panel` (a sibling, same parent space). */
  set(apex: THREE.Vector3, panel: THREE.Object3D, width: number, height: number, open: number, time: number) {
    panel.updateMatrix();
    const a = this.a.set(-width / 2, -height / 2, 0).applyMatrix4(panel.matrix);
    const b = this.b.set(width / 2, -height / 2, 0).applyMatrix4(panel.matrix);
    const p = this.pos;
    p.setXYZ(0, apex.x, apex.y, apex.z);
    const n = HoloBeam.SEGS;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      p.setXYZ(i + 1, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k);
    }
    p.needsUpdate = true;
    this.material.uniforms.uOpen!.value = open;
    this.material.uniforms.uTime!.value = time;
  }
}
