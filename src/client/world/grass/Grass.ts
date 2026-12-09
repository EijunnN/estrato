import * as THREE from "three";
import { mulberry32 } from "../../../shared/util/math";
import type { QualitySettings } from "../../render/Quality";
import { floorUniform } from "../../structures/floorMask";
import { depositUniform } from "../rock/rockMaterial";
import type { LocalHeightmap } from "../streaming/LocalHeightmap";
import { patchGrassShader } from "./grassShader";

/**
 * GPU grass field: ONE instanced draw call, zero CPU work per frame.
 * Blades live in a fixed square around the camera and wrap toroidally in the
 * vertex shader; heights come from the terrain heightmap texture, so the field
 * "scrolls" with the player for free. Wind + player push are done on the GPU.
 */
export class Grass {
  readonly mesh: THREE.Mesh;
  private readonly uniforms: Record<string, THREE.IUniform>;

  constructor(heightmap: LocalHeightmap, q: QualitySettings) {
    const radius = q.grassRadius;
    const side = radius * 2;
    const count = Math.floor(side * side * q.grassDensity * 0.785); // ~circle area

    // Blade: 7 verts tapered strip, uv.y = height along blade.
    const segs = 3;
    const bladePos: number[] = [];
    const bladeUv: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const w = 0.038 * (1 - t * 0.8);
      if (i < segs) {
        bladePos.push(-w, t, 0, w, t, 0);
        bladeUv.push(0, t, 1, t);
      } else {
        bladePos.push(0, 1, 0);
        bladeUv.push(0.5, 1);
      }
    }
    const index: number[] = [];
    for (let i = 0; i < segs - 1; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const lastBase = (segs - 1) * 2;
    index.push(lastBase, lastBase + 1, segs * 2);

    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(bladePos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(bladeUv, 2));
    geo.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(
        new Array(bladePos.length).fill(0).map((_, i) => (i % 3 === 2 ? 1 : 0)),
        3,
      ),
    );
    geo.setIndex(index);

    const rand = mulberry32(1337);
    const offsets = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      offsets[i * 4] = (rand() - 0.5) * side;
      offsets[i * 4 + 1] = (rand() - 0.5) * side;
      offsets[i * 4 + 2] = rand() * Math.PI * 2; // yaw
      offsets[i * 4 + 3] = rand(); // per-blade random
    }
    geo.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 4));
    geo.instanceCount = count;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);

    this.uniforms = {
      ...heightmap.uniforms,
      uCenter: { value: new THREE.Vector2() },
      uRadius: { value: radius },
      uTime: { value: 0 },
      uPlayers: { value: Array.from({ length: 8 }, () => new THREE.Vector3(1e5, 0, 1e5)) },
    };

    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, side: THREE.DoubleSide });
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms, { uDeposits: depositUniform, uFloors: floorUniform });
      patchGrassShader(shader);
    };
    mat.customProgramCacheKey = () => "grass-v3";

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    this.mesh.matrixAutoUpdate = false;
  }

  update(time: number, center: THREE.Vector3, players: THREE.Vector3[]) {
    this.uniforms.uTime!.value = time;
    (this.uniforms.uCenter!.value as THREE.Vector2).set(center.x, center.z);
    const arr = this.uniforms.uPlayers!.value as THREE.Vector3[];
    for (let i = 0; i < arr.length; i++) {
      const p = players[i];
      if (p) arr[i]!.copy(p);
      else arr[i]!.set(1e5, 0, 1e5);
    }
  }
}
