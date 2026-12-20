import { expect, test } from "bun:test";
import { createBloom } from "../../../src/client/render/post/bloom";

test("HDR bloom rejects non-finite samples before luminance and mip blur", () => {
  const bloom = createBloom();
  try {
    const shader = bloom.luminanceMaterial.fragmentShader;
    const read = shader.indexOf("texture2D(inputBuffer");
    const luma = shader.indexOf("luminance(texel.rgb)");
    expect(read).toBeGreaterThan(0);
    for (const op of ["isnan(texel)", "isinf(texel)", "texel = vec4(0.0)", "clamp(texel.rgb"]) {
      expect(shader.indexOf(op)).toBeGreaterThan(read);
      expect(shader.indexOf(op)).toBeLessThan(luma);
    }
    expect(bloom.mipmapBlurPass.levels).toBe(6);
    expect(bloom.intensity).toBe(1.1);
  } finally {
    bloom.dispose();
  }
});
