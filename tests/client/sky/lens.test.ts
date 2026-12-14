import { expect, test } from "bun:test";
import { ShaderMaterial, Vector3 } from "three";
import { cosmos } from "../../../src/client/orbit/art/sky";
import { DISK } from "../../../src/client/render/sky/lens/disk";
import { Sky } from "../../../src/client/render/sky/Sky";

test("the detailed surface sky shares the orbital lens without changing the legacy or lightweight modes", () => {
  const sun = new Vector3(0.2, 1, 0.4);
  for (const legacy of [false, true]) {
    for (const detailed of [true, false]) {
      const sky = new Sky(sun, legacy, detailed);
      const mat = sky.mesh.material;
      if (!(mat instanceof ShaderMaterial)) throw new Error("Missing sky shader");
      expect(mat.defines.SINGULARITY === 1).toBe(!legacy);
      expect(mat.defines.TRACE_DISK === 1).toBe(detailed && !legacy);
      if (detailed && !legacy) expect(mat.fragmentShader).toContain(DISK);
      sky.mesh.geometry.dispose();
      mat.dispose();
    }
  }
});

test("the two orbital regions share optics but keep independent clocks and planet visibility", () => {
  const station = cosmos();
  const deep = cosmos(true);
  station.material.uniforms.time!.value = 25;
  expect(deep.material.uniforms.time!.value).toBe(0);
  expect(station.material.defines.DEEP_SPACE).toBe(0);
  expect(deep.material.defines.DEEP_SPACE).toBe(1);
  for (const sky of [station, deep]) {
    expect(sky.material.fragmentShader).toContain(DISK);
    expect(sky.material.depthWrite).toBeFalse();
    expect(sky.material.depthTest).toBeTrue();
    sky.material.uniforms.grain!.value.dispose();
    sky.material.dispose();
    sky.geometry.dispose();
  }
});
