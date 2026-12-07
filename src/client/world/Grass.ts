import * as THREE from "three";
import { mulberry32 } from "../../shared/math";
import { GLSL_NOISE } from "../render/glsl";
import type { QualitySettings } from "../render/Quality";
import { GLSL_HEIGHTMAP, type LocalHeightmap } from "./LocalHeightmap";
import { GLSL_TERRAIN_MASKS } from "./Terrain";
import { GLSL_DEPOSITS, depositUniform } from "./materials";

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
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(new Array(bladePos.length).fill(0).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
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
      Object.assign(shader.uniforms, this.uniforms, { uDeposits: depositUniform });
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          /* glsl */ `#include <common>
          attribute vec4 aOffset;
          uniform float uRadius, uTime;
          uniform vec2 uCenter;
          uniform vec3 uPlayers[8];
          varying float vBladeT;
          varying float vRand;
          varying vec3 vWPosG;
          ${GLSL_NOISE}
          ${GLSL_TERRAIN_MASKS}
          ${GLSL_DEPOSITS}
          ${GLSL_HEIGHTMAP}
`,
        )
        .replace(
          "#include <beginnormal_vertex>",
          /* glsl */ `
          // Toroidal wrap around the camera.
          float side = uRadius * 2.0;
          vec2 rel = mod(aOffset.xy - uCenter + uRadius, side) - uRadius;
          vec2 base = uCenter + rel;
          float dist = length(rel);
          float h0 = terrainHeight(base);
          float e = uHMSpacing;
          float hx = terrainHeight(base + vec2(e, 0.0)) - terrainHeight(base - vec2(e, 0.0));
          float hz = terrainHeight(base + vec2(0.0, e)) - terrainHeight(base - vec2(0.0, e));
          vec3 tn = normalize(vec3(-hx, 2.0 * e, -hz));
          float apron;
          float mask = grassMask(vec3(base.x, h0, base.y), tn.y) * depositClear(base, apron) * (1.0 - apron * 0.7);
          float fade = 1.0 - smoothstep(uRadius * 0.6, uRadius, dist);
          float bladeH = (0.22 + 0.4 * aOffset.w) * mask * fade * (0.7 + 0.6 * vnoise2(base * 0.15));
          vBladeT = uv.y;
          vRand = aOffset.w;

          float c = cos(aOffset.z), s = sin(aOffset.z);
          vec3 objectNormal = normalize(vec3(0.0, 1.0, 0.0) + vec3(s, 0.0, c) * 0.35);`,
        )
        .replace(
          "#include <begin_vertex>",
          /* glsl */ `
          vec3 p = vec3(position.x * (0.8 + aOffset.w * 0.6), 0.0, 0.0);
          p = vec3(p.x * c, 0.0, -p.x * s);
          float t = uv.y;
          // Wind: large rolling gusts + small flutter, bends more toward the tip.
          float gust = fbm2(base * 0.05 + vec2(uTime * 0.25, uTime * 0.11));
          float flutter = sin(uTime * 3.5 + aOffset.w * 20.0 + base.x * 0.7) * 0.12;
          vec2 bend = vec2(0.65, 0.35) * (gust * 0.9 + flutter) ;
          // Players push grass away.
          for (int i = 0; i < 8; i++) {
            vec2 d = base - uPlayers[i].xz;
            float l = length(d);
            float infl = (1.0 - smoothstep(0.2, 0.9, l)) * step(abs(uPlayers[i].y - h0), 2.0);
            bend += (d / max(l, 0.001)) * infl * 1.3;
          }
          float bendAmt = t * t;
          p.xz += bend * bendAmt * bladeH;
          p.y = t * bladeH * (1.0 - 0.25 * dot(bend, bend) * bendAmt);
          vec3 transformed = vec3(base.x, h0, base.y) + p;
          vWPosG = transformed;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying float vBladeT;
          varying float vRand;
          varying vec3 vWPosG;
          ${GLSL_NOISE}`,
        )
        .replace(
          "#include <normal_fragment_begin>",
          // Same lighting on both faces of a blade (no dark back faces).
          "#include <normal_fragment_begin>\nnormal = normalize(vNormal);",
        )
        .replace(
          "#include <color_fragment>",
          /* glsl */ `#include <color_fragment>
          vec3 root = vec3(0.15, 0.27, 0.06);
          vec3 tip = mix(vec3(0.40, 0.52, 0.14), vec3(0.58, 0.55, 0.20), smoothstep(0.55, 0.8, fbm2(vWPosG.xz * 0.04)));
          diffuseColor.rgb = mix(root, tip, vBladeT) * (0.85 + 0.3 * vRand);`,
        )
        .replace(
          "#include <aomap_fragment>",
          `#include <aomap_fragment>
          reflectedLight.indirectDiffuse *= mix(0.6, 1.0, vBladeT);
          reflectedLight.directDiffuse *= mix(0.75, 1.0, vBladeT);`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          // Fake translucency: tips glow a little when lit.
          totalEmissiveRadiance += diffuseColor.rgb * vBladeT * vBladeT * 0.18;`,
        );
    };
    mat.customProgramCacheKey = () => "grass-v1";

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
