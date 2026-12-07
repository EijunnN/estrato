import * as THREE from "three";
import { WORLD } from "../../../shared/data/constants";
import { GLSL_NOISE } from "../../render/glsl";
import { GLSL_HEIGHTMAP, type LocalHeightmap } from "../streaming/LocalHeightmap";

/**
 * Lake surface at sea level. A large plane that follows the camera; depth comes
 * from the local terrain heightmap → depth-based color/absorption, transparent
 * shallows and animated shore foam. Reflections come from the baked sky
 * environment (so the planets reflect too), with animated micro-normals.
 */
export class Water {
  readonly mesh: THREE.Mesh;
  private readonly uniforms: Record<string, THREE.IUniform>;

  constructor(heightmap: LocalHeightmap) {
    this.uniforms = { ...heightmap.uniforms, uTime: { value: 0 } };
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.06,
      metalness: 0,
      transparent: true,
      side: THREE.DoubleSide,
      envMapIntensity: 1.15,
    });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWaterW;")
        .replace(
          "#include <worldpos_vertex>",
          "#include <worldpos_vertex>\nvWaterW = (modelMatrix * vec4(transformed, 1.0)).xyz;",
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vWaterW;
          uniform float uTime;
          ${GLSL_NOISE}
          ${GLSL_HEIGHTMAP}
          float wFoam;`,
        )
        .replace(
          "#include <color_fragment>",
          /* glsl */ `#include <color_fragment>
          {
            vec2 rel = (vWaterW.xz - uHMOrigin) / uHMSpacing;
            bool inside = all(greaterThan(rel, vec2(1.0))) && all(lessThan(rel, vec2(uHMVerts - 2.0)));
            float depth = inside ? max(${WORLD.SEA_LEVEL.toFixed(2)} - terrainHeight(vWaterW.xz), 0.0) : 30.0;
            float k = 1.0 - exp(-depth * 0.45);
            vec3 shallow = vec3(0.10, 0.42, 0.42);
            vec3 deep = vec3(0.015, 0.07, 0.10);
            diffuseColor.rgb = mix(shallow, deep, k);
            float n = vnoise2(vWaterW.xz * 1.6 + vec2(uTime * 0.35, -uTime * 0.2)) * 0.6 + vnoise2(vWaterW.xz * 4.0 - uTime * 0.5) * 0.4;
            float band = smoothstep(0.45, 0.0, depth + (n - 0.5) * 0.25);
            float wave = sin(depth * 10.0 - uTime * 2.2 + n * 3.0) * 0.5 + 0.5;
            wFoam = clamp(band * (0.6 + 0.4 * wave), 0.0, 1.0);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.95, 0.95), wFoam);
            diffuseColor.a = mix(mix(0.35, 0.94, 1.0 - exp(-depth * 0.9)), 1.0, wFoam * 0.8);
          }`,
        )
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, 0.7, wFoam);")
        .replace(
          "#include <normal_fragment_maps>",
          /* glsl */ `#include <normal_fragment_maps>
          {
            vec2 p = vWaterW.xz;
            float t = uTime;
            float e = 0.06;
            float h0 = vnoise2(p * 0.9 + vec2(t * 0.25, t * 0.11)) + vnoise2(p * 2.7 - vec2(t * 0.4, -t * 0.3)) * 0.5;
            float hx = vnoise2((p + vec2(e, 0.0)) * 0.9 + vec2(t * 0.25, t * 0.11)) + vnoise2((p + vec2(e, 0.0)) * 2.7 - vec2(t * 0.4, -t * 0.3)) * 0.5;
            float hz = vnoise2((p + vec2(0.0, e)) * 0.9 + vec2(t * 0.25, t * 0.11)) + vnoise2((p + vec2(0.0, e)) * 2.7 - vec2(t * 0.4, -t * 0.3)) * 0.5;
            vec3 pw = vec3(-(hx - h0) / e, 0.0, -(hz - h0) / e) * 0.12;
            float fade = 1.0 - smoothstep(30.0, 200.0, length(vViewPosition));
            normal = normalize(normal + (viewMatrix * vec4(pw, 0.0)).xyz * fade);
          }`,
        );
    };
    mat.customProgramCacheKey = () => "water-v1";
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), mat);
    this.mesh.position.y = WORLD.SEA_LEVEL;
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 10;
    this.mesh.frustumCulled = false;
  }

  update(time: number, camera: THREE.Vector3) {
    this.uniforms.uTime!.value = time;
    this.mesh.position.x = Math.round(camera.x / 64) * 64;
    this.mesh.position.z = Math.round(camera.z / 64) * 64;
  }
}
