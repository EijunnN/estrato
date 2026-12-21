import * as THREE from "three";
import { DataUtils } from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { ItemId } from "../../../shared/data/items";
import { MACHINE_FOR_ITEM } from "../../../shared/data/machines";
import { STRUCTURE_FOR_ITEM } from "../../../shared/data/structures";
import { createSuitMaterial } from "../../character/suitMaterial";
import { fitModel } from "../../holo/itemModel";
import { itemGeometry, itemMaterial } from "../../items/itemLibrary";
import { MachineView } from "../../machines/MachineView";
import { previewReady } from "../../machines/machineLibrary";
import { structureGeometry } from "../../structures/structureLibrary";

const SIZE = 112;

/**
 * Quick-bar thumbnails, rendered once per item from its real model (machines in the player's color, belts, cells,
 * drones…) in a small studio light, so a Mk1 and a Mk2 belt or a tower and a drone port tell apart at a glance. Kept
 * as data URLs the bar's <img> elements show.
 */
export class HotbarIcons {
  private readonly cache = new Map<ItemId, string>();
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
  private readonly pivot = new THREE.Group();
  private readonly body: THREE.MeshStandardMaterial;
  private env: THREE.Texture | null = null;

  constructor(
    private readonly gl: THREE.WebGLRenderer,
    hue: number,
  ) {
    this.body = createSuitMaterial(hue, false);
    const key = new THREE.DirectionalLight("#fff6ea", 2.4);
    key.position.set(2.5, 4, 3);
    const rim = new THREE.DirectionalLight("#8fe6ff", 1.6);
    rim.position.set(-3, 2.5, -2.5);
    this.scene.add(this.pivot, key, rim, new THREE.HemisphereLight("#e8f4ff", "#3a3430", 1.1));
    this.pivot.rotation.y = -0.7;
    this.camera.position.set(0, 1.45, 2.75);
    this.camera.lookAt(0, 0.47, 0);
  }

  /** The thumbnail, or null while the item's model is not loaded. */
  get(id: ItemId): string | null {
    const hit = this.cache.get(id);
    if (hit) return hit;
    const model = this.model(id);
    if (!model) return null;
    this.env ??= new THREE.PMREMGenerator(this.gl).fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.env;
    this.scene.environmentIntensity = 0.7;
    this.pivot.add(model.object);
    fitModel(model.object, 1);
    const url = this.shoot();
    this.pivot.remove(model.object);
    model.view?.dispose();
    this.cache.set(id, url);
    return url;
  }

  private model(id: ItemId): { object: THREE.Object3D; view: MachineView | null } | null {
    const type = MACHINE_FOR_ITEM[id];
    if (type) {
      if (!previewReady(type)) return null;
      const view = new MachineView(type, this.body);
      view.apply({ working: false, powered: true, fill: 0.6, load: 0.5 }, 1);
      view.group.traverse((o) => {
        o.frustumCulled = false;
      });
      return { object: view.group, view };
    }
    const piece = STRUCTURE_FOR_ITEM[id];
    const geometry = piece ? structureGeometry(piece) : itemGeometry(id);
    return geometry ? { object: new THREE.Mesh(geometry, itemMaterial()), view: null } : null;
  }

  /** Render offscreen in linear HDR, then expose, tone map and encode to sRGB by hand (straight alpha). */
  private shoot(): string {
    const gl = this.gl;
    const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4, type: THREE.HalfFloatType });
    const prevTarget = gl.getRenderTarget();
    const prevColor = gl.getClearColor(new THREE.Color());
    const prevAlpha = gl.getClearAlpha();
    gl.setRenderTarget(target);
    gl.setClearColor(0x000000, 0);
    gl.clear();
    gl.render(this.scene, this.camera);
    const px = new Uint16Array(SIZE * SIZE * 4);
    gl.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, px);
    gl.setRenderTarget(prevTarget);
    gl.setClearColor(prevColor, prevAlpha);
    target.dispose();

    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    const img = ctx.createImageData(SIZE, SIZE);
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const src = ((SIZE - 1 - y) * SIZE + x) * 4; // GL rows are bottom-up
        const dst = (y * SIZE + x) * 4;
        const a = Math.min(1, DataUtils.fromHalfFloat(px[src + 3] ?? 0));
        if (a <= 0.003) continue;
        for (let c = 0; c < 3; c++) {
          const lin = DataUtils.fromHalfFloat(px[src + c] ?? 0) / a;
          img.data[dst + c] = 255 * (1 - Math.exp(-lin * 2.1)) ** (1 / 2.2);
        }
        img.data[dst + 3] = 255 * a;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL("image/png");
  }
}
