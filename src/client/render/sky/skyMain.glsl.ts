/**
 * Sky fragment `main`: atmosphere → red planet → giant + rings (correct
 * front/back ordering, mutual shadows) → icy moon → sun disk → clouds.
 */
export const SKY_MAIN_GLSL = /* glsl */ `
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  float sunDot = max(dot(d, uSunDir), 0.0);
  vec3 sky = atmosphere(d);
  vec3 col = sky + stars(d) * uNight * smoothstep(0.0, 0.12, h);

  if (h > -0.05) {
    // Daytime atmosphere veils celestial bodies; more haze near the horizon (none in the dark night).
    float T = mix(mix(0.72, 0.97, smoothstep(-0.02, 0.4, h)), 1.0, uNight * 0.9);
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
        ringCol = ringAlbedo(rr) * (0.04 + 0.22 * uNight + 1.25 * shadow * face * fwd) + inscatter;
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
      // At night the sun lights it from under the horizon: it glows over the land, the brightest thing in the sky.
      vec3 c = alb * (lit * 1.35 + 0.06 + uNight * 0.42) + term;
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
      vec3 c = alb * (lit * 1.5 + 0.02 + uNight * 0.5) + alb * shine;
      c += vec3(0.4, 0.7, 1.0) * pow(1.0 - max(dot(nm, -d), 0.0), 3.0) * 0.5 * smoothstep(-0.2, 0.3, ndl);
      col = mix(col, c + inscatter, T);
    }
  }

  // HDR sun disk (in front of the sky, behind clouds).
  col += uSunColor * smoothstep(0.9993, 0.9997, sunDot) * 30.0 * smoothstep(-0.03, 0.01, uSunDir.y);

  // Clouds: project onto a high plane, two fbm layers drifting (in front of planets).
  if (h > 0.0) {
    vec2 uv = d.xz / (h + 0.08) * 1.4;
    float n = fbm2(uv + vec2(uTime * 0.006, uTime * 0.002));
    n = n * 0.75 + fbm2(uv * 2.7 - vec2(uTime * 0.01, 0.0)) * 0.35;
    float cover = smoothstep(0.55, 0.88, n) * smoothstep(0.0, 0.18, h);
    vec3 cloudLit = mix(vec3(0.78, 0.82, 0.9), vec3(1.25, 1.18, 1.05), pow(sunDot, 4.0)) * uCloudLight;
    float silver = pow(sunDot, 20.0) * (1.0 - smoothstep(0.6, 0.9, n)) * 2.0 * (1.0 - uNight);
    col = mix(col, cloudLit * (0.85 + 0.25 * n) + uSunColor * silver, cover * 0.85);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;
