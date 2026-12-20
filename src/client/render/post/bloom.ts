import { BloomEffect } from "postprocessing";

/** A single non-finite HDR sample would poison every overlapping blur tile.
 * Reject it before the first downsample, without another fullscreen pass. */
export function createBloom() {
  const bloom = new BloomEffect({
    intensity: 1.1,
    luminanceThreshold: 0.9,
    luminanceSmoothing: 0.25,
    mipmapBlur: true,
    radius: 0.7,
    levels: 6,
  });
  const material = bloom.luminanceMaterial;
  material.fragmentShader = material.fragmentShader.replace(
    /vec4 texel\s*=\s*texture2D\(inputBuffer,\s*vUv\);/,
    `$&
 if(any(isnan(texel)) || any(isinf(texel))) texel = vec4(0.0);
 texel.rgb=clamp(texel.rgb,vec3(0.0),vec3(4096.0));
 `,
  );
  return bloom;
}
