import * as THREE from "three";

/** Shared by every crystal: seconds, for the slow breathing of their glow. */
export const coreTime = { value: 0 };

/**
 * The Stratic Core's material: baked vertex colors (violet crystal, gold rings) whose `_glow` attribute (from
 * Blender) drives a slow breathing emission, bright enough for the bloom to halo it at night.
 */
export function createCoreMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.2 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = coreTime;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float _glow;\nvarying float vGlow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = _glow;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nvarying float vGlow;")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow * (2.2 + 0.8 * sin(uTime * 1.6));",
      );
  };
  m.customProgramCacheKey = () => "stratic-core-v1";
  return m;
}

let halo: THREE.Texture | null = null;

/** A soft violet glow with a faint gold rim, for the sprite behind each crystal. */
export function haloTexture(): THREE.Texture {
  if (halo) return halo;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  if (g) {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(214,170,255,0.9)");
    r.addColorStop(0.3, "rgba(150,80,255,0.45)");
    r.addColorStop(0.62, "rgba(255,196,90,0.16)");
    r.addColorStop(1, "rgba(120,60,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  }
  halo = new THREE.CanvasTexture(c);
  halo.colorSpace = THREE.SRGBColorSpace;
  return halo;
}
