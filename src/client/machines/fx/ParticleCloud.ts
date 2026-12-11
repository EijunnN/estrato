import * as THREE from "three";
import { createCloudMaterial } from "./cloudMaterial";

/** One particle to emit: fill it in and pass it to `emit` (reuse it: nothing is allocated). */
export interface Puff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Seconds it lives. */
  life: number;
  /** Size (m) when born and when it dies. */
  from: number;
  to: number;
  r: number;
  g: number;
  b: number;
  /** Peak opacity. */
  a: number;
  /** Upward acceleration (m/s²; negative falls). */
  lift: number;
  /** Share of its speed it loses per second (0..1). */
  drag: number;
}

export const puff = (): Puff => ({
  ...{ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, from: 1, to: 1 },
  ...{ r: 1, g: 1, b: 1, a: 1, lift: 0, drag: 0 },
});

/** Floats per particle in the simulation arrays: position, velocity, age, life, from, to, rgb, a, lift, drag. */
const F = 16;

/**
 * A fixed pool of soft particles drawn as one InstancedMesh: they rise or fall,
 * drift with the breeze, grow, and fade in quickly and out slowly, gone before
 * they die. When full, a new one replaces the oldest slot. No allocations per frame.
 */
export class ParticleCloud {
  readonly mesh: THREE.InstancedMesh;
  private readonly sim: Float32Array;
  private readonly data: THREE.InstancedBufferAttribute;
  private readonly tint: THREE.InstancedBufferAttribute;
  private readonly material: THREE.ShaderMaterial;
  private next = 0;

  constructor(
    readonly cap: number,
    kind: "smoke" | "spark",
    /** How much lighter (smoke) a particle gets by the end of its life (0 = none). */
    private readonly lighten = 0,
    /** Share of its life it takes to fade in: puffs swell in, sparks are born at full heat. */
    private readonly attack = 0.12,
  ) {
    this.sim = new Float32Array(cap * F);
    const geo = new THREE.PlaneGeometry(1, 1);
    this.data = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("aData", this.data);
    geo.setAttribute("aTint", this.tint);
    this.material = createCloudMaterial(kind);
    this.mesh = new THREE.InstancedMesh(geo, this.material, cap);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = kind === "smoke" ? 2 : 3;
  }

  emit(p: Puff) {
    const s = this.sim;
    const o = this.next * F;
    this.next = (this.next + 1) % this.cap;
    s[o] = p.x;
    s[o + 1] = p.y;
    s[o + 2] = p.z;
    s[o + 3] = p.vx;
    s[o + 4] = p.vy;
    s[o + 5] = p.vz;
    s[o + 6] = 0;
    s[o + 7] = p.life;
    s[o + 8] = p.from;
    s[o + 9] = p.to;
    s[o + 10] = p.r;
    s[o + 11] = p.g;
    s[o + 12] = p.b;
    s[o + 13] = p.a;
    s[o + 14] = p.lift;
    s[o + 15] = p.drag;
  }

  /** Advance every live particle by `dt` and upload the live ones (wind: breeze in m/s). */
  update(dt: number, windX: number, windZ: number) {
    const s = this.sim;
    const data = this.data.array as Float32Array;
    const tint = this.tint.array as Float32Array;
    let n = 0;
    for (let i = 0; i < this.cap; i++) {
      const o = i * F;
      const life = s[o + 7]!;
      if (life <= 0) continue;
      const age = s[o + 6]! + dt;
      if (age >= life) {
        s[o + 7] = 0;
        continue;
      }
      s[o + 6] = age;
      const keep = Math.max(0, 1 - s[o + 15]! * dt);
      const t = age / life;
      // Velocity eases toward the breeze as the particle ages; lift pushes it up (or pulls it down).
      s[o + 3] = s[o + 3]! * keep + windX * t * dt;
      s[o + 4] = s[o + 4]! * keep + s[o + 14]! * dt;
      s[o + 5] = s[o + 5]! * keep + windZ * t * dt;
      s[o] = s[o]! + s[o + 3]! * dt;
      s[o + 1] = s[o + 1]! + s[o + 4]! * dt;
      s[o + 2] = s[o + 2]! + s[o + 5]! * dt;
      const fade = Math.min(1, t / this.attack) * (1 - t) ** 1.4;
      const light = 1 + this.lighten * t; // smoke thins and pales as it rises (sparks keep their HDR color)
      const d = n * 4;
      data[d] = s[o]!;
      data[d + 1] = s[o + 1]!;
      data[d + 2] = s[o + 2]!;
      // Pack the stable pool slot above the size (all billboards are <32 m).
      // gl_InstanceID changes when an older puff expires and the upload compacts.
      data[d + 3] = i * 32 + s[o + 8]! + (s[o + 9]! - s[o + 8]!) * Math.sqrt(t);
      for (let c = 0; c < 3; c++) tint[d + c] = this.lighten > 0 ? Math.min(1, s[o + 10 + c]! * light) : s[o + 10 + c]!;
      tint[d + 3] = s[o + 13]! * fade;
      n++;
    }
    this.mesh.count = n;
    if (n === 0) return;
    this.data.clearUpdateRanges();
    this.data.addUpdateRange(0, n * 4);
    this.data.needsUpdate = true;
    this.tint.clearUpdateRanges();
    this.tint.addUpdateRange(0, n * 4);
    this.tint.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
