/**
 * GLSL helpers for the celestial bodies: ray/sphere tests, sun visibility,
 * ring density/color, gas-giant albedo (bands + storm) and the atmosphere.
 * Requires the uniforms declared in SKY_UNIFORMS_GLSL.
 */
export const SKY_BODIES_GLSL = /* glsl */ `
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
  // Squares by hand: pow() of a negative base is NaN on D3D, and NaN shows as black blocks through the bloom.
  vec3 sq = vec3(dot(dv, t1) / 0.2, dot(dv, uRingN) / 0.09, dot(dv, t2) / 0.2);
  float e = dot(sq, sq);
  float storm = 1.0 - smoothstep(0.55, 1.0, e);
  float swirl = sin(e * 14.0 + turb * 6.0) * 0.5 + 0.5;
  col = mix(col, mix(vec3(0.78, 0.33, 0.18), vec3(0.95, 0.7, 0.5), swirl * 0.5), storm);
  col *= mix(1.0, 0.62, smoothstep(0.55, 0.95, abs(lat)));   // darker poles
  return col;
}

// Faint stars: one per cell of a direction grid, at a random spot in it, some bluer, some warmer, twinkling.
vec3 stars(vec3 d) {
  vec3 g = d * 170.0;
  vec3 cell = floor(g);
  float h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  if (h < 0.965) return vec3(0.0);
  vec3 spot = vec3(fract(h * 17.0), fract(h * 113.0), fract(h * 271.0)) * 0.6 + 0.2;
  float r = length(fract(g) - spot);
  float k = smoothstep(0.16, 0.0, r) * (h - 0.965) / 0.035;
  float tw = 0.75 + 0.25 * sin(uTime * (1.5 + h * 3.0) + h * 40.0);
  return mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.86, 0.7), fract(h * 7.0)) * k * tw * 1.6;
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

`;
