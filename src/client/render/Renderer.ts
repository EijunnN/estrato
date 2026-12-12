import {
  BloomEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
  SMAAEffect,
  SMAAPreset,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from "postprocessing";
import * as THREE from "three";
import { AoPass } from "./post/aoPass";
import { aoActive } from "./post/receiveAo";
import type { QualitySettings } from "./Quality";

/**
 * Owns the WebGL renderer and the post stack:
 *   scene (HDR, half-float) → bloom + AgX tonemap + vignette (one merged pass) → SMAA
 * Includes dynamic resolution scaling to hold frame rate.
 */
export class Renderer {
  readonly gl: THREE.WebGLRenderer;
  readonly composer: EffectComposer;
  private ao?: AoPass;
  private resScale = 1;
  private basePixelRatio: number;
  private slowFrames = 0;
  private fastFrames = 0;
  dynamicResolution = true;
  /** Offscreen work that must see this frame's camera, just before the main render (the menu's frosted glass). */
  beforeRender: (gl: THREE.WebGLRenderer) => void = () => {};

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly scene: THREE.Scene,
    readonly camera: THREE.PerspectiveCamera,
    readonly quality: QualitySettings,
  ) {
    this.gl = new THREE.WebGLRenderer({
      canvas,
      antialias: false, // SMAA in post; MSAA is wasted on an HDR composer target
      powerPreference: "high-performance",
      stencil: false,
      depth: true,
    });
    this.gl.toneMapping = THREE.NoToneMapping; // done in post
    this.gl.outputColorSpace = THREE.SRGBColorSpace;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.info.autoReset = false;

    this.basePixelRatio = Math.min(window.devicePixelRatio || 1, quality.maxPixelRatio);
    this.gl.setPixelRatio(this.basePixelRatio);

    this.composer = new EffectComposer(this.gl, { frameBufferType: THREE.HalfFloatType });
    this.composer.addPass(new RenderPass(scene, camera));

    const effects = [];
    if (quality.bloom) {
      effects.push(
        new BloomEffect({
          intensity: 1.1,
          luminanceThreshold: 0.9,
          luminanceSmoothing: 0.25,
          mipmapBlur: true,
          radius: 0.7,
          levels: 6,
        }),
      );
    }
    effects.push(new VignetteEffect({ offset: 0.32, darkness: 0.48 }));
    effects.push(new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }));
    this.composer.addPass(new EffectPass(camera, ...effects));
    if (quality.antialias) this.composer.addPass(new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.HIGH })));

    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.gl.setPixelRatio(this.basePixelRatio * this.resScale);
    this.composer.setSize(w, h, true);
    this.gl.setSize(w, h, true);
  }

  setAo(on: boolean) {
    if (on && !this.ao && this.gl.extensions.has("EXT_color_buffer_float")) {
      this.ao = new AoPass(this.scene, this.camera);
      this.composer.addPass(this.ao, 0);
    }
    if (this.ao) this.ao.enabled = on;
  }

  get resolutionScale() {
    return this.resScale;
  }

  render(dt: number, frameMs: number) {
    this.gl.info.reset();
    this.beforeRender(this.gl);
    aoActive.value = this.ao?.enabled === true;
    this.composer.render(dt);
    aoActive.value = false;
    if (this.dynamicResolution) this.adaptResolution(frameMs);
  }

  /** Lower render resolution under sustained load, raise it back when there's headroom. */
  private adaptResolution(frameMs: number) {
    if (frameMs > 19) {
      this.slowFrames++;
      this.fastFrames = 0;
    } else if (frameMs < 14.5) {
      this.fastFrames++;
      this.slowFrames = 0;
    } else {
      this.slowFrames = this.fastFrames = 0;
    }
    let next = this.resScale;
    if (this.slowFrames > 45) next = Math.max(0.55, this.resScale - 0.1);
    else if (this.fastFrames > 240) next = Math.min(1, this.resScale + 0.05);
    if (next !== this.resScale) {
      this.resScale = next;
      this.slowFrames = this.fastFrames = 0;
      this.resize();
    }
  }
}
