import { expect, test } from "bun:test";
import * as THREE from "three";
import { BACKDROP_DIV, backdropSize, HoloBackdrop } from "../../../src/client/holo/glass/HoloBackdrop";
import { createPanelMaterial } from "../../../src/client/holo/holoMaterial";

test("the frosted-glass backdrop is drawn at a quarter of the width and height, never below 1 × 1", () => {
  expect(BACKDROP_DIV).toBe(4);
  expect(backdropSize(1920, 1080)).toEqual([480, 270]);
  expect(backdropSize(2560, 1441)).toEqual([640, 360]);
  expect(backdropSize(3, 2)).toEqual([1, 1]);
  expect(backdropSize(0, 0)).toEqual([1, 1]);
});

test("the wrist panel reads the backdrop's own uniforms, and falls back to smoked glass without one", () => {
  const backdrop = new HoloBackdrop();
  const mat = createPanelMaterial(new THREE.Texture(), backdrop.uniforms);
  expect(mat.uniforms.uBackdrop).toBe(backdrop.uniforms.uBackdrop);
  expect(mat.uniforms.uResolution).toBe(backdrop.uniforms.uResolution);
  expect(mat.uniforms.uHasBackdrop?.value).toBe(0);
  expect(mat.fragmentShader).toContain("bg / (1.0 + bg * 0.85)");
  const plain = createPanelMaterial(new THREE.Texture());
  expect(plain.uniforms.uHasBackdrop?.value).toBe(0);
  expect(plain.uniforms.uBackdrop?.value).toBeNull();
});

test("with the menu hidden the backdrop does no work at all (and says there is none)", () => {
  const backdrop = new HoloBackdrop();
  backdrop.uniforms.uHasBackdrop.value = 1;
  const hidden = new THREE.Group();
  hidden.visible = false;
  // No renderer is touched: a stand-in that throws on any use proves it.
  const gl = new Proxy(
    {},
    {
      get: () => {
        throw new Error("rendered while hidden");
      },
    },
  ) as THREE.WebGLRenderer;
  backdrop.capture(gl, new THREE.Scene(), new THREE.PerspectiveCamera(), hidden);
  expect(backdrop.uniforms.uHasBackdrop.value).toBe(0);
});
