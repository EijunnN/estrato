import { expect, test } from "bun:test";
import { Color, Scene, ShaderMaterial, Vector3 } from "three";
import { solar } from "../../../src/client/render/atmo/air";
import { DayNight } from "../../../src/client/render/DayNight";
import { Lighting } from "../../../src/client/render/Lighting";
import { QUALITY } from "../../../src/client/render/Quality";
import { Sky } from "../../../src/client/render/sky/Sky";

function setup(legacy = false) {
  const scene = new Scene();
  const light = new Lighting(scene, QUALITY.low);
  const sky = new Sky(light.sunDir, legacy);
  const fog = new Color();
  const cycle = new DayNight(light, sky, scene, fog);
  return { sky, light, cycle, fog };
}

test("the singularity and comparison sky share one orbital bearing and preserve depth", () => {
  const { sky } = setup();
  const old = setup(true).sky;
  expect(sky.giantDir.length()).toBeCloseTo(1);
  expect(old.giantDir.equals(sky.giantDir)).toBe(true);
  for (const dome of [sky, old]) {
    const mat = dome.mesh.material;
    if (!(mat instanceof ShaderMaterial)) throw new Error("Missing sky material");
    expect(mat.defines.SINGULARITY === 1).toBe(!dome.legacy);
    expect(mat.depthWrite).toBe(false);
    expect(mat.depthTest).toBe(true);
    const dir = dome.giantDir.clone();
    dome.update(19, new Vector3(420, 8, -202));
    expect(dome.giantDir.equals(dir)).toBe(true);
    expect(dome.uniforms.uTime?.value).toBe(19);
  }
});

test("night uses warm disk light while solar elevation and fog still track the clock", () => {
  const saved = solar.value.clone();
  try {
    const { sky, light, cycle, fog } = setup();
    for (const t of [0.25, 0.49, 0.5, 0.54, 0.75, 0]) {
      cycle.set(t);
      cycle.update(0);
      expect(fog.equals(sky.horizon)).toBe(true);
      expect(light.sun.intensity).toBeGreaterThanOrEqual(0);
      if (t === 0.25) expect(light.dir.equals(sky.sunNow)).toBe(true);
      if (t === 0.75) {
        expect(light.dir.equals(sky.giantDir)).toBe(true);
        expect(light.sun.color.r).toBeGreaterThan(light.sun.color.b);
        expect(solar.value.y).toBeLessThan(0);
        expect(light.hemi.color.b).toBeGreaterThan(light.hemi.color.r);
      }
    }
  } finally {
    solar.value.copy(saved);
  }
});
