import * as THREE from "three";
import { GLSL_NOISE } from "../glsl";
import { SKY_BODIES_GLSL } from "./skyBodies.glsl";
import { SKY_MAIN_GLSL } from "./skyMain.glsl";
import { SKY_UNIFORMS_GLSL } from "./skyUniforms.glsl";

/** Unit direction from azimuth (around +Y, from +X toward +Z) and elevation, in degrees. */
function dirAzEl(azDeg: number, elDeg: number) {
  const az = THREE.MathUtils.degToRad(azDeg);
  const el = THREE.MathUtils.degToRad(elDeg);
  return new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
}

/**
 * Procedural sky dome:
 *  - analytic atmosphere gradient + HDR sun disk (feeds bloom) + drifting fbm clouds
 *  - ray-traced celestial bodies: a colossal ringed gas giant (turbulent bands,
 *    storm, terminator, atmosphere halo, ring↔planet shadows) and an icy moon
 *    grazing its limb as if about to collide, plus a small distant red planet.
 * The dome renders LAST with depth test at the far plane, so only pixels where
 * the sky is actually visible run this (expensive) shader.
 * Also baked into a PMREM environment so PBR reflections match.
 */
export class Sky {
  readonly mesh: THREE.Mesh;
  readonly uniforms: Record<string, THREE.IUniform>;
  /** Toward the sun now (DayNight moves it), and toward the gas giant (fixed: the night's light comes from there). */
  readonly sunNow: THREE.Vector3;
  readonly giantDir: THREE.Vector3;
  /** Sky colors DayNight tints with the hour, and the light on the clouds. */
  readonly zenith = new THREE.Color("#2b63b8");
  readonly horizon = new THREE.Color("#b5cfe3");
  readonly ground = new THREE.Color("#5d6a6e");
  readonly sunColor = new THREE.Color("#fff1d6");
  readonly cloudLight = new THREE.Color(1, 1, 1);

  constructor(sunDir: THREE.Vector3) {
    const sun = sunDir.clone().normalize();
    const sunAz = THREE.MathUtils.radToDeg(Math.atan2(sun.z, sun.x));

    // Layout relative to the sun: by night it shows a real phase (a crescent at dusk, half at midnight), by day a
    // lit face over the blue.
    const giantDir = dirAzEl(sunAz + 150, 24);
    this.giantDir = giantDir;
    this.sunNow = sun;
    const moonDir = dirAzEl(sunAz + 135, 16.5);
    const redDir = dirAzEl(sunAz - 70, 38);
    const giantDist = 1000,
      moonDist = 560,
      redDist = 1500;

    this.uniforms = {
      uSunDir: { value: sun },
      uTime: { value: 0 },
      uNight: { value: 0 },
      uCloudLight: { value: this.cloudLight },
      uZenith: { value: this.zenith },
      uHorizon: { value: this.horizon },
      uGround: { value: this.ground },
      uSunColor: { value: this.sunColor },
      uGiantPos: { value: giantDir.clone().multiplyScalar(giantDist) },
      uGiantR: { value: giantDist * Math.sin(0.27) },
      uRingN: { value: new THREE.Vector3(0.18, 1.0, 0.55).normalize() },
      uMoonPos: { value: moonDir.clone().multiplyScalar(moonDist) },
      uMoonR: { value: moonDist * Math.sin(0.095) },
      uRedPos: { value: redDir.clone().multiplyScalar(redDist) },
      uRedR: { value: redDist * Math.sin(0.028) },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true,
      fog: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
          gl_Position = p.xyww; // depth = 1.0 → behind everything, rejected by early-z where covered
        }`,
      fragmentShader: [SKY_UNIFORMS_GLSL, GLSL_NOISE, SKY_BODIES_GLSL, SKY_MAIN_GLSL].join("\n"),
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1000; // after all opaque geometry → early-z skips covered pixels
    this.mesh.matrixAutoUpdate = false;
  }

  /** Bake an environment map (prefiltered for roughness) from the sky. */
  bakeEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.add(this.mesh.clone());
    const rt = pmrem.fromScene(envScene, 0, 0.1, 2000);
    pmrem.dispose();
    return rt.texture;
  }

  update(time: number, cameraPos: THREE.Vector3) {
    this.uniforms.uTime!.value = time;
    this.mesh.position.copy(cameraPos);
    this.mesh.updateMatrix();
    this.mesh.updateMatrixWorld();
  }
}
