import * as THREE from "three";

/** At most this many real lights for every floodlight in the world: the ones nearest the camera. */
const POOL = 5;
/** Warm white. */
const WARM = new THREE.Color("#ffe2b0");
const _p = new THREE.Vector3();

/** A lit floodlight: its reflector bar (the light leaves from there, toward the bar's +Z, tilted down). */
export interface FloodSource {
  head: THREE.Object3D;
}

/**
 * The lights the floodlights share. Each tower shows its glowing reflectors on its own (emissive, with bloom), but
 * three.js lights cost every lit pixel, so only the POOL lit towers nearest the camera cast real light: spot lights
 * aimed down and forward from their heads, reassigned every frame. Made on first use (one shader rebuild) and then
 * kept, switched off when unused, so their number never changes.
 */
class FloodlightPool {
  private readonly lit = new Set<FloodSource>();
  private readonly lights: THREE.SpotLight[] = [];

  set(src: FloodSource, on: boolean) {
    if (on) this.lit.add(src);
    else this.lit.delete(src);
  }

  /** Every frame: the nearest lit towers to `eye` get the lights. */
  update(eye: THREE.Vector3) {
    if (!this.lit.size && !this.lights.length) return;
    const near = [...this.lit]
      .filter((s) => s.head.parent)
      .map((s) => ({ s, d: s.head.getWorldPosition(_p).distanceToSquared(eye) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, POOL);
    const root = near[0] ? top(near[0].s.head) : null;
    if (root && !this.lights.length) this.make(root);
    this.lights.forEach((light, i) => {
      const src = near[i]?.s;
      light.visible = !!src;
      if (!src) return;
      src.head.updateWorldMatrix(true, false);
      src.head.localToWorld(light.position.set(0, -0.3, 0.3));
      src.head.localToWorld(light.target.position.set(0, -10.5, 15));
      light.target.updateMatrixWorld();
    });
  }

  private make(root: THREE.Object3D) {
    for (let i = 0; i < POOL; i++) {
      const light = new THREE.SpotLight(WARM, 900, 70, 0.95, 0.55, 1.6);
      light.castShadow = false;
      root.add(light, light.target);
      this.lights.push(light);
    }
  }
}

const top = (o: THREE.Object3D) => {
  let r = o;
  while (r.parent) r = r.parent;
  return r;
};

export const floodlights = new FloodlightPool();
