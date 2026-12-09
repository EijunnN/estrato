import * as THREE from "three";
import type { Ground } from "../world/streaming/Ground";

interface P {
  alive: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  spin: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
}

/** Fixed-capacity instanced particle pool (no allocations at runtime). */
class Pool {
  readonly mesh: THREE.InstancedMesh;
  private readonly ps: P[];
  private cursor = 0;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();

  constructor(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    readonly cap: number,
    readonly gravity: number,
    readonly bounce: boolean,
    readonly stretch: boolean,
  ) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.ps = Array.from({ length: cap }, () => ({
      alive: false,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      spin: new THREE.Vector3(),
      life: 0,
      maxLife: 1,
      size: 1,
    }));
  }

  emit(pos: THREE.Vector3, vel: THREE.Vector3, life: number, size: number) {
    const p = this.ps[this.cursor]!;
    this.cursor = (this.cursor + 1) % this.cap;
    p.alive = true;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    p.spin.set(Math.random() * 20 - 10, Math.random() * 20 - 10, Math.random() * 20 - 10);
    p.life = p.maxLife = life;
    p.size = size;
  }

  update(dt: number, grid: Ground) {
    let n = 0;
    for (const p of this.ps) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      p.vel.y -= this.gravity * dt;
      p.vel.multiplyScalar(1 - 0.6 * dt);
      p.pos.addScaledVector(p.vel, dt);
      const g = grid.height(p.pos.x, p.pos.z);
      if (p.pos.y < g + p.size * 0.5) {
        if (!this.bounce) {
          p.life = Math.min(p.life, 0.05);
        } else {
          p.pos.y = g + p.size * 0.5;
          p.vel.y = Math.abs(p.vel.y) * 0.3;
          p.vel.x *= 0.6;
          p.vel.z *= 0.6;
          p.spin.multiplyScalar(0.6);
        }
      }
      const k = Math.min(1, p.life / (p.maxLife * 0.3));
      if (this.stretch) {
        // Orient along velocity, stretch with speed (sparks).
        const sp = p.vel.length();
        this.q.setFromUnitVectors(UP, this.s.copy(p.vel).divideScalar(sp || 1));
        this.s.set(p.size * k, p.size * (1 + sp * 0.6) * k, p.size * k);
      } else {
        p.rot.x += p.spin.x * dt;
        p.rot.y += p.spin.y * dt;
        p.rot.z += p.spin.z * dt;
        this.q.setFromEuler(p.rot);
        this.s.setScalar(p.size * k);
      }
      this.m.compose(p.pos, this.q, this.s);
      this.mesh.setMatrixAt(n++, this.m);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = n > 0;
  }
}

const UP = new THREE.Vector3(0, 1, 0);

/** Mining debris (rock chips that bounce), hot sparks (HDR, bloom) and dust. */
export class Particles {
  readonly group = new THREE.Group();
  private readonly chips: Pool;
  private readonly sparks: Pool;
  private readonly dust: Pool;
  private readonly v = new THREE.Vector3();

  constructor(private readonly grid: Ground) {
    const chipMat = new THREE.MeshStandardMaterial({
      color: "#5a4136",
      roughness: 0.7,
      metalness: 0.3,
      flatShading: true,
    });
    this.chips = new Pool(new THREE.IcosahedronGeometry(1, 0), chipMat, 160, 14, true, false);
    this.chips.mesh.castShadow = true;
    const sparkMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 2.4, 0.6) });
    this.sparks = new Pool(new THREE.BoxGeometry(1, 1, 1), sparkMat, 160, 9, false, true);
    const dustMat = new THREE.MeshStandardMaterial({
      color: "#8a7766",
      roughness: 1,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    this.dust = new Pool(new THREE.IcosahedronGeometry(1, 1), dustMat, 60, -0.4, false, false);
    this.group.add(this.chips.mesh, this.sparks.mesh, this.dust.mesh);
  }

  oreImpact(point: THREE.Vector3, normal: THREE.Vector3, strong: boolean) {
    const chips = strong ? 9 : 4;
    for (let i = 0; i < chips; i++) {
      this.randomCone(normal, 0.8, 2.5 + Math.random() * 3.5);
      this.v.y += 2.2;
      this.chips.emit(point, this.v, 1.2 + Math.random() * 1.2, 0.025 + Math.random() * 0.045);
    }
    const sparks = strong ? 14 : 6;
    for (let i = 0; i < sparks; i++) {
      this.randomCone(normal, 1.1, 3 + Math.random() * 6);
      this.sparks.emit(point, this.v, 0.25 + Math.random() * 0.35, 0.008 + Math.random() * 0.006);
    }
    for (let i = 0; i < 3; i++) {
      this.randomCone(normal, 1.2, 0.4 + Math.random() * 0.6);
      this.dust.emit(point, this.v, 0.8 + Math.random() * 0.6, 0.12 + Math.random() * 0.15);
    }
  }

  /** Sparks off a zipline's pulley, thrown back along the ride (`back`: unit vector); more on a live cable. */
  zipSparks(point: THREE.Vector3, back: THREE.Vector3, live: boolean) {
    for (let i = 0, n = live ? 3 : 1; i < n; i++) {
      this.randomCone(back, 0.7, 2 + Math.random() * (live ? 6 : 3));
      this.sparks.emit(point, this.v, 0.18 + Math.random() * 0.3, (live ? 0.012 : 0.008) + Math.random() * 0.006);
    }
  }

  groundPuff(point: THREE.Vector3) {
    for (let i = 0; i < 4; i++) {
      this.v.set(Math.random() - 0.5, 0.6 + Math.random() * 0.5, Math.random() - 0.5);
      this.dust.emit(point, this.v, 0.7 + Math.random() * 0.5, 0.1 + Math.random() * 0.12);
    }
  }

  private randomCone(n: THREE.Vector3, spread: number, speed: number) {
    this.v.set(
      n.x + (Math.random() - 0.5) * spread * 2,
      n.y + (Math.random() - 0.5) * spread * 2,
      n.z + (Math.random() - 0.5) * spread * 2,
    );
    this.v.normalize().multiplyScalar(speed);
  }

  update(dt: number) {
    this.chips.update(dt, this.grid);
    this.sparks.update(dt, this.grid);
    this.dust.update(dt, this.grid);
  }
}
