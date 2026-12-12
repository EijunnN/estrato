import { BlendFunction, DepthDownsamplingPass, EffectPass, NormalPass, Pass, SSAOEffect } from "postprocessing";
import * as THREE from "three";
import { AO_LAYER, aoMap } from "./receiveAo";

/**
 * Render occlusion before the beauty pass, so transparent layers, displays and
 * the RIG never see a multiply over their final color. Only receivers sample it.
 */
export class AoPass extends Pass {
  private readonly eye = new THREE.PerspectiveCamera();
  private readonly normals: NormalPass;
  private readonly downsample: DepthDownsamplingPass;
  private readonly resolve: EffectPass;
  private readonly effect: SSAOEffect;
  private readonly surface = new THREE.WebGLRenderTarget(1, 1, {
    depthTexture: new THREE.DepthTexture(1, 1),
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  private readonly mask = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  // Pure occlusion, normalized against black. Actual HDR luminance is evaluated by the receiver.
  private readonly black = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });

  constructor(
    scene: THREE.Scene,
    private readonly source: THREE.PerspectiveCamera,
  ) {
    super("IndustrialAO");
    this.needsSwap = false;
    this.syncCamera();
    this.normals = new NormalPass(scene, this.eye, { renderTarget: this.surface });
    this.downsample = new DepthDownsamplingPass({ normalBuffer: this.normals.texture, resolutionScale: 0.5 });
    this.effect = new SSAOEffect(this.eye, this.normals.texture, {
      normalDepthBuffer: this.downsample.texture,
      depthAwareUpsampling: true,
      resolutionScale: 0.5,
      blendFunction: BlendFunction.SRC,
      samples: 12,
      rings: 5,
      radius: 0.095,
      bias: 0.034,
      intensity: 1.65,
      worldDistanceThreshold: 41,
      worldDistanceFalloff: 16,
      worldProximityThreshold: 0.55,
      worldProximityFalloff: 0.95,
      luminanceInfluence: 0.7,
    });
    this.resolve = new EffectPass(this.eye, this.effect);
    this.downsample.setDepthTexture(this.surface.depthTexture!);
    this.resolve.setDepthTexture(this.surface.depthTexture!);
  }

  private syncCamera() {
    this.eye.copy(this.source, false);
    this.eye.layers.set(AO_LAYER);
    this.eye.far = 64;
    this.eye.updateProjectionMatrix();
    this.eye.updateMatrixWorld();
  }

  override initialize(gl: THREE.WebGLRenderer, alpha: boolean, type: number) {
    this.normals.initialize(gl, alpha, type);
    this.downsample.initialize(gl, alpha, type);
    this.resolve.initialize(gl, alpha, type);
    gl.initRenderTarget(this.black);
  }

  override setSize(width: number, height: number) {
    this.normals.setSize(width, height);
    this.downsample.setSize(width, height);
    this.resolve.setSize(width, height);
    this.mask.setSize(width, height);
  }

  override render(gl: THREE.WebGLRenderer) {
    this.syncCamera();
    this.effect.mainCamera = this.eye;
    this.normals.render(gl, null, null);
    this.downsample.render(gl, null, null);
    this.resolve.render(gl, this.black, this.mask);
    aoMap.value = this.mask.texture;
  }
}
