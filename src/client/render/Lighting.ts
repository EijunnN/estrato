import * as THREE from "three";
import type { QualitySettings } from "./Quality";

/**
 * Sun + sky ambient. The sun's shadow frustum follows the player and is snapped
 * to shadow-map texels so shadows don't shimmer while moving.
 */
export class Lighting {
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly sunDir = new THREE.Vector3(0.55, 0.62, 0.36).normalize();
  private readonly shadowDistance: number;
  private readonly tmp = new THREE.Vector3();
  private readonly lightSpace = new THREE.Matrix4();
  private readonly lightSpaceInv = new THREE.Matrix4();

  constructor(scene: THREE.Scene, q: QualitySettings) {
    this.hemi = new THREE.HemisphereLight("#bcd6ff", "#6b5a44", 0.35);
    scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight("#fff0d8", 3.4);
    this.sun.castShadow = true;
    this.shadowDistance = q.shadowDistance;
    const s = this.sun.shadow;
    s.mapSize.set(q.shadowMapSize, q.shadowMapSize);
    s.camera.left = s.camera.bottom = -q.shadowDistance / 2;
    s.camera.right = s.camera.top = q.shadowDistance / 2;
    s.camera.near = 1;
    s.camera.far = 300;
    s.bias = -0.0004;
    s.normalBias = 0.035;
    s.radius = 3;
    scene.add(this.sun, this.sun.target);

    this.lightSpace.lookAt(new THREE.Vector3(), this.sunDir.clone().negate(), new THREE.Vector3(0, 1, 0));
    this.lightSpaceInv.copy(this.lightSpace).invert();
  }

  /** Center the shadow frustum ahead of the player, texel-snapped. */
  update(focus: THREE.Vector3) {
    const texel = this.shadowDistance / this.sun.shadow.mapSize.x;
    // Move into light space, snap, move back.
    const p = this.tmp.copy(focus).applyMatrix4(this.lightSpaceInv);
    p.x = Math.round(p.x / texel) * texel;
    p.y = Math.round(p.y / texel) * texel;
    p.applyMatrix4(this.lightSpace);
    this.sun.target.position.copy(p);
    this.sun.position.copy(p).addScaledVector(this.sunDir, 150);
    this.sun.target.updateMatrixWorld();
  }
}
