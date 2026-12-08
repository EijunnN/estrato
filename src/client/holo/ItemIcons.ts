import * as THREE from "three";
import { ITEMS, type ItemId } from "../../shared/data/items";
import { loadModels, type ModelLibrary } from "../world/models/modelLibrary";
import { createHoloMaterial } from "./holoMaterial";
import { buildItemModel, fitModel } from "./itemModel";

const SIZE = 128;

/**
 * Item icons for the wrist menu, rendered once from the real 3D models as small
 * holograms tinted with each item's color (transparent background), then kept
 * as canvases the UI draws like images.
 */
export class ItemIcons {
  private readonly cache = new Map<ItemId, HTMLCanvasElement>();
  private library: ModelLibrary | null = null;

  constructor(private readonly gl: THREE.WebGLRenderer) {
    loadModels().then(
      (lib) => {
        this.library = lib;
      },
      () => undefined,
    );
  }

  /** The icon, or null while its model is still loading. */
  get(id: ItemId): HTMLCanvasElement | null {
    const hit = this.cache.get(id);
    if (hit) return hit;
    const material = createHoloMaterial(new THREE.Color("#ffffff"));
    material.uniforms.uTime!.value = 0.35;
    const model = buildItemModel(id, material, this.library);
    if (!model) {
      material.dispose();
      return null;
    }
    model.machine?.apply({ working: false, powered: true, fill: 0.6, load: 0.5 }, 1);
    const c = new THREE.Color(ITEMS[id].color);
    const canvas = this.render(model.object, [c.r, c.g, c.b]);
    model.machine?.dispose();
    material.dispose();
    this.cache.set(id, canvas);
    return canvas;
  }

  private render(object: THREE.Object3D, tint: number[]): HTMLCanvasElement {
    const scene = new THREE.Scene();
    const pivot = new THREE.Group();
    pivot.add(object);
    pivot.rotation.y = -0.65;
    scene.add(pivot);
    fitModel(object, 1);
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
    camera.position.set(0, 1.25, 2.55);
    camera.lookAt(0, 0.45, 0);
    const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4 });
    const gl = this.gl;
    const prevTarget = gl.getRenderTarget();
    const prevColor = gl.getClearColor(new THREE.Color());
    const prevAlpha = gl.getClearAlpha();
    gl.setRenderTarget(target);
    gl.setClearColor(0x000000, 0);
    gl.clear();
    gl.render(scene, camera);
    const pixels = new Uint8Array(SIZE * SIZE * 4);
    gl.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels);
    gl.setRenderTarget(prevTarget);
    gl.setClearColor(prevColor, prevAlpha);
    target.dispose();

    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return canvas;
    const img = ctx.createImageData(SIZE, SIZE);
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const src = ((SIZE - 1 - y) * SIZE + x) * 4; // GL rows are bottom-up
        const dst = (y * SIZE + x) * 4;
        // Brightness from the hologram render, hue from the item: light parts stay bright, the rest takes the color.
        const v = Math.min(1, (Math.max(pixels[src]!, pixels[src + 1]!, pixels[src + 2]!) / 255) ** (1 / 2.2));
        for (let c = 0; c < 3; c++) img.data[dst + c] = 255 * Math.min(1, tint[c]! * v * 1.25 + v ** 4 * 0.35);
        img.data[dst + 3] = Math.min(255, v * 380);
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }
}
