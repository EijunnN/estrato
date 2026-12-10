import * as THREE from "three";
import { createBlurMaterial } from "./blurMaterial";

/** The backdrop is drawn at a quarter of the width and height (1/16 of the pixels). */
export const BACKDROP_DIV = 4;
/** Blur taps are spread this many quarter-res texels apart, and the H+V pair runs twice: a deep, creamy frost. */
const SPREAD = 2;
const ROUNDS = 2;

/** Quarter-resolution size for a drawing buffer of w × h pixels (never below 1 × 1). */
export function backdropSize(w: number, h: number): [number, number] {
  return [Math.max(1, Math.round(w / BACKDROP_DIV)), Math.max(1, Math.round(h / BACKDROP_DIV))];
}

/** What the wrist panel's shader reads: the blurred world behind it and the viewport it was taken at. */
export interface GlassUniforms {
  uBackdrop: { value: THREE.Texture | null };
  uResolution: { value: THREE.Vector2 };
  uHasBackdrop: { value: number };
}

/** The panel's fallback until a backdrop exists (and in tests without WebGL): the old smoked glass. */
export const noGlass = (): GlassUniforms => ({
  uBackdrop: { value: null },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uHasBackdrop: { value: 0 },
});

const target = (depth: boolean) =>
  new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: depth,
    generateMipmaps: false,
  });

/**
 * Frosted glass behind the R·I·G hologram: while the menu shows, the world is
 * rendered once more without it at quarter resolution (linear HDR, last
 * frame's shadow maps) and blurred in two passes; the panel samples that
 * through its own screen position. With the menu closed it costs nothing.
 */
export class HoloBackdrop {
  readonly uniforms: GlassUniforms = noGlass();
  private readonly a = target(true);
  private readonly b = target(false);
  private readonly blur = createBlurMaterial();
  private readonly quad = new THREE.Scene();
  private readonly ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly size = new THREE.Vector2();

  constructor() {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blur);
    mesh.frustumCulled = false;
    this.quad.add(mesh);
  }

  /** Before the frame's main render: `hide` is the hologram (skipped, and nothing done, while it is hidden). */
  capture(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, hide: THREE.Object3D) {
    if (!hide.visible) {
      this.uniforms.uHasBackdrop.value = 0;
      return;
    }
    gl.getDrawingBufferSize(this.size);
    const [w, h] = backdropSize(this.size.x, this.size.y);
    if (this.a.width !== w || this.a.height !== h) {
      this.a.setSize(w, h);
      this.b.setSize(w, h);
    }
    const prev = gl.getRenderTarget();
    const shadows = gl.shadowMap.autoUpdate;
    gl.shadowMap.autoUpdate = false;
    hide.visible = false;
    gl.setRenderTarget(this.a);
    gl.render(scene, camera);
    hide.visible = true;
    gl.shadowMap.autoUpdate = shadows;
    for (let i = 0; i < ROUNDS; i++) {
      this.pass(gl, this.a, this.b, SPREAD / w, 0);
      this.pass(gl, this.b, this.a, 0, SPREAD / h);
    }
    gl.setRenderTarget(prev);
    this.uniforms.uBackdrop.value = this.a.texture;
    this.uniforms.uResolution.value.copy(this.size);
    this.uniforms.uHasBackdrop.value = 1;
  }

  private pass(
    gl: THREE.WebGLRenderer,
    from: THREE.WebGLRenderTarget,
    to: THREE.WebGLRenderTarget,
    x: number,
    y: number,
  ) {
    this.blur.uniforms.tMap!.value = from.texture;
    this.blur.uniforms.uStep!.value.set(x, y);
    gl.setRenderTarget(to);
    gl.render(this.quad, this.ortho);
  }
}
