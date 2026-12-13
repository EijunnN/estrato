import * as THREE from "three";

/**
 * The suit's lamp (L): a warm spotlight on the camera, off by default. It stays in the scene at zero intensity when
 * off, so toggling never recompiles materials.
 */
export class Flashlight {
  readonly light = new THREE.SpotLight("#fff1dc", 0, 48, 0.45, 0.55, 1.4);
  on = false;
  private level = 0;

  /** `click`: the switch's sound. */
  constructor(
    camera: THREE.Camera,
    private readonly click: (on: boolean) => void,
  ) {
    // Ahead of the tool in hand, so the beam lights the world and not the tool an arm's length away.
    this.light.position.set(0.05, 0.02, -0.95);
    this.light.target.position.set(0.05, -0.12, -2);
    camera.add(this.light, this.light.target);
  }

  toggle() {
    this.on = !this.on;
    this.click(this.on);
  }

  /** A quick warm-up and a quicker fade. */
  update(dt: number) {
    this.level += ((this.on ? 1 : 0) - this.level) * Math.min(1, dt * (this.on ? 14 : 22));
    // Removing the light changes NUM_SPOT_LIGHTS and recompiles the entire lit scene.
    if (!this.on && this.level < 0.005) this.level = 0;
    this.light.intensity = this.level * 90;
  }
}
