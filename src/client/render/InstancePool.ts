import * as THREE from "three";

/**
 * Fixed-capacity InstancedMesh refilled in bulk: `reset()`, `push()` per
 * instance (copying a precomputed matrix), then `commit()` once.
 */
export class InstancePool {
  readonly mesh: THREE.InstancedMesh;
  count = 0;

  constructor(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    readonly cap: number,
    shadows: boolean,
    tinted = false,
  ) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadows;
    this.mesh.receiveShadow = true;
    this.mesh.count = 0;
    if (tinted) this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
  }

  reset() {
    this.count = 0;
  }

  /** Append instance `i` from packed arrays (16 floats per matrix, 3 per tint). */
  push(mats: Float32Array, i: number, tints?: Float32Array): boolean {
    if (this.count >= this.cap) return false;
    this.mesh.instanceMatrix.array.set(mats.subarray(i * 16, i * 16 + 16), this.count * 16);
    const color = this.mesh.instanceColor;
    if (tints && color) color.array.set(tints.subarray(i * 3, i * 3 + 3), this.count * 3);
    this.count++;
    return true;
  }

  commit() {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
