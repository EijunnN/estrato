import * as THREE from "three";
import { GLSL_NOISE } from "./glsl";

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

  constructor(sunDir: THREE.Vector3) {
    const sun = sunDir.clone().normalize();
    const sunAz = THREE.MathUtils.radToDeg(Math.atan2(sun.z, sun.x));

    // Layout relative to the sun so lighting is always dramatic (partial crescent + lit rim).
    const giantDir = dirAzEl(sunAz + 112, 23);
    const moonDir = dirAzEl(sunAz + 96.5, 15.5);
    const redDir = dirAzEl(sunAz - 70, 38);
    const giantDist = 1000, moonDist = 560, redDist = 1500;

    this.uniforms = {
      uSunDir: { value: sun },
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color("#2b63b8") },
      uHorizon: { value: new THREE.Color("#b5cfe3") },
      uGround: { value: new THREE.Color("#5d6a6e") },
      uSunColor: { value: new THREE.Color("#fff1d6") },
      uGiantPos: { value: giantDir.clone().multiplyScalar(giantDist) },
      uGiantR: { value: giantDist * Math.sin(0.3) },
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
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir, uZenith, uHorizon, uGround, uSunColor;
        uniform float uTime;
        uniform vec3 uGiantPos, uRingN, uMoonPos, uRedPos;
        uniform float uGiantR, uMoonR, uRedR;
        varying vec3 vDir;
        ${GLSL_NOISE}

        // Ray from origin. Returns t of nearest hit (or -1) and the surface normal.
        float raySphere(vec3 rd, vec3 c, float r, out vec3 n) {
          float b = dot(rd, c);
          float h = b * b - (dot(c, c) - r * r);
          if (h < 0.0 || b < 0.0) { n = vec3(0.0); return -1.0; }
          float t = b - sqrt(h);
          n = normalize(rd * t - c);
          return t;
        }
        // Soft visibility of the sun from point p past a sphere (1 = lit).
        float sunPastSphere(vec3 p, vec3 c, float r) {
          vec3 oc = c - p;
          float b = dot(oc, uSunDir);
          if (b < 0.0) return 1.0;
          float d = sqrt(max(dot(oc, oc) - b * b, 0.0));
          return smoothstep(r * 0.97, r * 1.03, d);
        }

        float ringDensity(float rr) {
          if (rr < 1.28 || rr > 2.4) return 0.0;
          float d = smoothstep(1.28, 1.36, rr) * (1.0 - smoothstep(2.28, 2.4, rr));
          d *= 0.4 + 0.6 * vnoise2(vec2(rr * 36.0, 0.5));
          d *= 0.7 + 0.3 * vnoise2(vec2(rr * 190.0, 3.0));
          d *= mix(0.3, 1.0, smoothstep(1.48, 1.58, rr));               // faint inner ring
          d *= 1.0 - 0.92 * (1.0 - smoothstep(0.012, 0.03, abs(rr - 1.96))); // main gap
          d *= 1.0 - 0.6 * (1.0 - smoothstep(0.004, 0.01, abs(rr - 2.2)));  // thin outer gap
          return d;
        }
        vec3 ringAlbedo(float rr) {
          return mix(vec3(0.92, 0.80, 0.62), vec3(0.62, 0.46, 0.34), vnoise2(vec2(rr * 22.0, 7.0)));
        }

        vec3 giantAlbedo(vec3 n) {
          float lat = dot(n, uRingN);
          vec3 q = n * 3.2;
          float turb = fbm3(q + vec3(uTime * 0.004, 0.0, 0.0));
          float b = lat * 10.0 + turb * 2.2 + sin(lat * 37.0 + turb * 4.0) * 0.25;
          float s1 = sin(b) * 0.5 + 0.5;
          float s2 = sin(b * 2.3 + 1.0) * 0.5 + 0.5;
          vec3 col = mix(mix(vec3(0.93, 0.76, 0.52), vec3(0.70, 0.38, 0.20), s1),
                         mix(vec3(0.97, 0.90, 0.74), vec3(0.50, 0.28, 0.17), s2),
                         smoothstep(0.3, 0.7, vnoise3(q * 1.6)));
          // Great storm: rust oval with swirled rim.
          vec3 t1 = normalize(cross(uRingN, vec3(0.0, 0.0, 1.0)));
          vec3 t2 = cross(uRingN, t1);
          vec3 sc = normalize(-normalize(uGiantPos) * 0.9 + t1 * 0.35 - uRingN * 0.32);
          vec3 dv = n - sc;
          float e = pow(dot(dv, t1) / 0.2, 2.0) + pow(dot(dv, uRingN) / 0.09, 2.0) + pow(dot(dv, t2) / 0.2, 2.0);
          float storm = 1.0 - smoothstep(0.55, 1.0, e);
          float swirl = sin(e * 14.0 + turb * 6.0) * 0.5 + 0.5;
          col = mix(col, mix(vec3(0.78, 0.33, 0.18), vec3(0.95, 0.7, 0.5), swirl * 0.5), storm);
          col *= mix(1.0, 0.62, smoothstep(0.55, 0.95, abs(lat)));   // darker poles
          return col;
        }

        vec3 atmosphere(vec3 d) {
          float h = d.y;
          float sunDot = max(dot(d, uSunDir), 0.0);
          vec3 col = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.45));
          col = mix(col, uGround, smoothstep(0.0, -0.25, h));
          float horizonGlow = exp(-abs(h) * 9.0);
          col += vec3(1.0, 0.75, 0.5) * horizonGlow * 0.18 * (0.4 + 0.6 * pow(sunDot, 3.0));
          col += uSunColor * pow(sunDot, 64.0) * 0.9;
          col += uSunColor * pow(sunDot, 8.0) * 0.12;
          return col;
        }

        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          float sunDot = max(dot(d, uSunDir), 0.0);
          vec3 sky = atmosphere(d);
          vec3 col = sky;

          if (h > -0.05) {
            // Daytime atmosphere veils celestial bodies; more haze near the horizon.
            float T = mix(0.72, 0.97, smoothstep(-0.02, 0.4, h));
            vec3 inscatter = sky * 0.16;

            // ---- Distant red planet ----
            vec3 nr;
            if (raySphere(d, uRedPos, uRedR, nr) > 0.0) {
              float l = smoothstep(-0.1, 0.4, dot(nr, uSunDir));
              vec3 alb = mix(vec3(0.62, 0.26, 0.16), vec3(0.85, 0.5, 0.32), fbm3(nr * 5.0));
              col = mix(col, alb * (0.05 + 1.2 * l) + inscatter, T * 0.9);
            }

            // ---- Gas giant + rings ----
            vec3 ng;
            float tg = raySphere(d, uGiantPos, uGiantR, ng);
            float dn = dot(d, uRingN);
            float tr = abs(dn) > 1e-4 ? dot(uGiantPos, uRingN) / dn : -1.0;
            vec3 ringCol = vec3(0.0);
            float ringA = 0.0;
            if (tr > 0.0) {
              vec3 rp = d * tr;
              float rr = length(rp - uGiantPos) / uGiantR;
              ringA = ringDensity(rr);
              if (ringA > 0.0) {
                float shadow = sunPastSphere(rp, uGiantPos, uGiantR);
                // Lit face vs. back face (transmitted light), forward scattering toward the sun.
                float sameSide = step(0.0, dot(uSunDir, uRingN) * dot(-d, uRingN));
                float face = mix(0.35, 1.0, sameSide);
                float fwd = 1.0 + 1.5 * pow(sunDot, 6.0);
                ringCol = ringAlbedo(rr) * (0.04 + 1.25 * shadow * face * fwd) + inscatter;
                ringA = clamp(ringA * 1.25, 0.0, 0.97);
              }
            }
            bool ringInFront = ringA > 0.0 && (tg < 0.0 || tr < tg);
            if (ringA > 0.0 && !ringInFront) col = mix(col, ringCol, ringA * T);

            // Atmospheric halo just outside the limb (lit side).
            float bb = dot(d, uGiantPos);
            if (tg < 0.0 && bb > 0.0) {
              float perp = sqrt(max(dot(uGiantPos, uGiantPos) - bb * bb, 0.0));
              float x = (perp - uGiantR) / uGiantR;
              vec3 limbN = normalize(d * bb - uGiantPos);
              float litLimb = smoothstep(-0.25, 0.5, dot(limbN, uSunDir));
              col += vec3(1.0, 0.8, 0.55) * exp(-x * 28.0) * 0.55 * litLimb * T;
            }

            if (tg > 0.0) {
              vec3 p = d * tg;
              float ndl = dot(ng, uSunDir);
              float lit = smoothstep(-0.18, 0.5, ndl) * (0.3 + 0.7 * max(ndl, 0.0));
              // Ring shadow cast onto the planet.
              float ts = dot(uGiantPos - p, uRingN) / dot(uSunDir, uRingN);
              if (ts > 0.0) {
                float rr = length(p + uSunDir * ts - uGiantPos) / uGiantR;
                lit *= 1.0 - 0.85 * ringDensity(rr);
              }
              vec3 alb = giantAlbedo(ng);
              // Warm terminator + faint ring-shine on the night side.
              vec3 term = vec3(1.0, 0.55, 0.3) * smoothstep(0.25, 0.0, abs(ndl)) * 0.25 * step(-0.05, ndl);
              vec3 c = alb * (lit * 1.35 + 0.06) + term;
              float fres = pow(1.0 - max(dot(ng, -d), 0.0), 4.0);
              c += vec3(1.0, 0.82, 0.6) * fres * smoothstep(-0.3, 0.4, ndl) * 0.9;
              col = mix(col, c + inscatter, T);
            }
            if (ringInFront) col = mix(col, ringCol, ringA * T);

            // ---- Icy moon grazing the giant ----
            vec3 nm;
            if (raySphere(d, uMoonPos, uMoonR, nm) > 0.0) {
              vec3 p = d * dot(d, uMoonPos);
              float ndl = dot(nm, uSunDir);
              float lit = smoothstep(-0.05, 0.3, ndl) * max(ndl, 0.0) * sunPastSphere(p, uGiantPos, uGiantR);
              float cr = 1.0 - abs(vnoise3(nm * 9.0) * 2.0 - 1.0);
              float cracks = smoothstep(0.9, 0.98, cr);
              vec3 alb = mix(vec3(0.62, 0.70, 0.80), vec3(0.9, 0.94, 0.98), fbm3(nm * 4.0));
              alb = mix(alb, vec3(0.35, 0.6, 0.85), cracks);
              // Warm light bounced from the giant on the moon's dark side.
              vec3 toGiant = normalize(uGiantPos - uMoonPos);
              vec3 shine = vec3(0.9, 0.6, 0.35) * max(dot(nm, toGiant), 0.0) * 0.14;
              vec3 c = alb * (lit * 1.5 + 0.02) + alb * shine;
              c += vec3(0.4, 0.7, 1.0) * pow(1.0 - max(dot(nm, -d), 0.0), 3.0) * 0.5 * smoothstep(-0.2, 0.3, ndl);
              col = mix(col, c + inscatter, T);
            }
          }

          // HDR sun disk (in front of the sky, behind clouds).
          col += uSunColor * smoothstep(0.9993, 0.9997, sunDot) * 30.0;

          // Clouds: project onto a high plane, two fbm layers drifting (in front of planets).
          if (h > 0.0) {
            vec2 uv = d.xz / (h + 0.08) * 1.4;
            float n = fbm2(uv + vec2(uTime * 0.006, uTime * 0.002));
            n = n * 0.75 + fbm2(uv * 2.7 - vec2(uTime * 0.01, 0.0)) * 0.35;
            float cover = smoothstep(0.55, 0.88, n) * smoothstep(0.0, 0.18, h);
            vec3 cloudLit = mix(vec3(0.78, 0.82, 0.9), vec3(1.25, 1.18, 1.05), pow(sunDot, 4.0));
            float silver = pow(sunDot, 20.0) * (1.0 - smoothstep(0.6, 0.9, n)) * 2.0;
            col = mix(col, cloudLit * (0.85 + 0.25 * n) + uSunColor * silver, cover * 0.85);
          }
          gl_FragColor = vec4(col, 1.0);
        }`,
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
