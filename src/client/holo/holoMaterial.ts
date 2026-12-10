import * as THREE from "three";
import { type GlassUniforms, noGlass } from "./glass/HoloBackdrop";

/** Depth squeezed into the nearest 5% so camera-attached holograms never clip into the world. */
const NEAR_DEPTH = "gl_Position.z = gl_Position.z * 0.05 - 0.95 * gl_Position.w;";

const HASH = "float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }";

/**
 * The projected wrist panel: the UI canvas as light, with scanlines, a faint
 * flicker and an "unfold" reveal that sweeps up from the projector with
 * glitching rows while `uOpen` goes 0 → 1. Behind the light sits frosted
 * glass: the blurred world (`glass`, see HoloBackdrop), HDR-compressed and
 * smoked, or plain smoked glass while there is no backdrop.
 */
export function createPanelMaterial(map: THREE.Texture, glass: GlassUniforms = noGlass()): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uTime: { value: 0 }, uOpen: { value: 0 }, ...glass },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        ${NEAR_DEPTH}
      }`,
    fragmentShader: `
      uniform sampler2D uMap, uBackdrop;
      uniform float uTime, uOpen, uHasBackdrop;
      uniform vec2 uResolution;
      varying vec2 vUv;
      ${HASH}
      // The blurred world behind this pixel (5 taps smooth the quarter-res texels), with its
      // HDR squeezed so a lit machine screen or the sun becomes a soft glow, never a glare.
      vec3 frosted() {
        vec2 s = gl_FragCoord.xy / uResolution;
        vec2 d = 6.0 / uResolution;
        vec3 bg = texture2D(uBackdrop, s).rgb * 0.4;
        bg += texture2D(uBackdrop, s + d).rgb * 0.15;
        bg += texture2D(uBackdrop, s - d).rgb * 0.15;
        bg += texture2D(uBackdrop, s + vec2(d.x, -d.y)).rgb * 0.15;
        bg += texture2D(uBackdrop, s + vec2(-d.x, d.y)).rgb * 0.15;
        return bg / (1.0 + bg * 0.85);
      }
      void main() {
        vec2 uv = vUv;
        float front = uOpen * 1.15;
        float g = hash(vec2(floor(uv.y * 70.0), floor(uTime * 30.0)));
        uv.x += (g - 0.5) * 0.06 * (1.0 - uOpen) * step(0.72, g);
        vec4 tex = texture2D(uMap, uv);
        vec3 col = tex.rgb;
        float scan = 0.84 + 0.16 * sin(uv.y * 950.0 - uTime * 9.0);
        float band = 0.9 + 0.1 * smoothstep(0.0, 0.02, abs(fract(uv.y * 1.3 - uTime * 0.25) - 0.5));
        float flick = 0.95 + 0.05 * sin(uTime * 41.0) * sin(uTime * 13.0);
        col *= scan * band * flick;
        col += vec3(0.25, 0.85, 1.0) * exp(-abs(uv.y - front) * 70.0) * (1.0 - uOpen * 0.8);
        float shown = 1.0 - smoothstep(front - 0.02, front, uv.y);
        float opaque = smoothstep(0.9, 1.0, tex.a); // fully opaque canvas (the map's terrain, the guide's viewer)
        // Premultiplied: out = rgb + dst * (1 - alpha). The UI is light on top of the glass.
        if (uHasBackdrop < 0.5) {
          gl_FragColor = vec4(col * shown * 1.15, (0.8 + 0.17 * opaque) * shown);
          return;
        }
        // Frosted glass: about a quarter of the blurred world over a dark smoked tint (almost
        // solid behind opaque canvas). It replaces the sharp world entirely once unfolded: even
        // a 5 % leak of an HDR machine screen stays readable behind the text.
        vec3 glass = mix(vec3(0.014, 0.045, 0.072), frosted(), mix(0.22, 0.03, opaque));
        gl_FragColor = vec4((col * 1.15 + glass) * shown, shown);
      }`,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
}

export interface HoloOptions {
  /** Camera-attached (wrist menu) instead of placed in the world (build ghosts). */
  nearDepth?: boolean;
  opacity?: number;
}

/**
 * Solid-light look for 3D holograms (menu previews, build ghosts): fresnel rim,
 * a faint body and scan bands sweeping up in object space.
 */
export function createHoloMaterial(color: THREE.ColorRepresentation, o: HoloOptions = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uOpacity: { value: o.opacity ?? 1 } },
    vertexShader: `
      varying vec3 vNormal, vView;
      varying float vY;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = -mv.xyz;
        vY = position.y;
        gl_Position = projectionMatrix * mv;
        ${o.nearDepth ? NEAR_DEPTH : ""}
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime, uOpacity;
      varying vec3 vNormal, vView;
      varying float vY;
      void main() {
        // pow() of a negative base is NaN on the GPU, and one NaN pixel turns into black
        // blocks through the bloom: keep f in 0..1 (dot can round past 1) and never normalize zero.
        float ln = length(vNormal);
        vec3 n = ln > 1e-6 ? vNormal / ln : vec3(0.0, 0.0, 1.0);
        float f = clamp(1.0 - abs(dot(n, normalize(vView))), 0.0, 1.0);
        float rim = pow(f, 2.2);
        float scan = smoothstep(0.92, 1.0, fract(vY * 1.6 - uTime * 0.6));
        float lines = 0.75 + 0.25 * sin(vY * 160.0);
        vec3 col = uColor * (0.1 + rim * 1.6 + scan * 0.8) * lines;
        gl_FragColor = vec4(col * uOpacity, 1.0);
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    depthTest: !o.nearDepth,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

/** A small arrow cursor drawn once into a canvas. */
export function createCursorMaterial(): THREE.MeshBasicMaterial {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#e6fdff";
    g.strokeStyle = "#0a6c88";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(32, 32);
    g.lineTo(32, 60);
    g.lineTo(40, 52);
    g.lineTo(48, 62);
    g.lineTo(53, 59);
    g.lineTo(45, 49);
    g.lineTo(56, 48);
    g.closePath();
    g.stroke();
    g.fill();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}
