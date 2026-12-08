import * as THREE from "three";
import type { Audio } from "../audio/Audio";
import { InstancePool } from "../render/InstancePool";
import { findTree } from "../world/vegetation/treeQuery";
import type { Vegetation } from "../world/vegetation/Vegetation";
import type { Particles } from "./Particles";

interface Falling {
  root: THREE.Group;
  pools: InstancePool[];
  axis: THREE.Vector3;
  height: number;
  angle: number;
  vel: number;
  /** Seconds since it hit the ground (-1 while falling). */
  down: number;
}

const REST = Math.PI / 2 - 0.06;
const _q = new THREE.Quaternion();
const _top = new THREE.Vector3();

/**
 * Felled trees: the standing instance disappears and a single copy of the same
 * model (same materials, tint and scale) tips over away from the woodcutter,
 * accelerating like a real trunk, hits the ground with dust and a thud, then
 * sinks out of sight. Trees never grow back.
 */
export class TreeFelling {
  readonly group = new THREE.Group();
  private readonly falling: Falling[] = [];

  constructor(
    private readonly veg: Vegetation,
    private readonly particles: Particles,
    private readonly audio: Audio,
  ) {}

  /** Bring tree `id` down, falling away from (fromX, fromZ). */
  fell(id: number, fromX: number, fromZ: number) {
    const ref = findTree(this.veg, id);
    this.veg.fell(id);
    if (!ref) return;
    const { chunk, index } = ref;
    const world = new THREE.Matrix4().fromArray(chunk.treeMats, index * 16);
    const base = new THREE.Vector3().setFromMatrixPosition(world);
    const local = new THREE.Matrix4()
      .makeTranslation(-base.x, -base.y, -base.z)
      .multiply(world)
      .toArray(new Float32Array(16));
    const tint = chunk.tints.slice(index * 3, index * 3 + 3);
    const model = this.veg.trees.detailed(chunk.treeSpecies[index]!, chunk.treeVariant[index]!);
    const root = new THREE.Group();
    root.position.copy(base);
    const pools: InstancePool[] = [];
    for (const src of [model.trunk, model.foliage]) {
      if (!src) continue;
      const tinted = src === model.foliage;
      const p = new InstancePool(src.mesh.geometry, src.mesh.material as THREE.Material, 1, true, tinted);
      p.mesh.customDepthMaterial = src.mesh.customDepthMaterial;
      p.reset();
      p.push(local, 0, tinted ? tint : undefined);
      p.commit();
      p.mesh.visible = true;
      p.mesh.frustumCulled = false;
      root.add(p.mesh);
      pools.push(p);
    }
    const dir = new THREE.Vector3(base.x - fromX, 0, base.z - fromZ);
    if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0);
    dir.normalize();
    const scale = new THREE.Vector3().setFromMatrixScale(world).y;
    this.group.add(root);
    this.falling.push({
      root,
      pools,
      axis: new THREE.Vector3(dir.z, 0, -dir.x),
      height: 7 * scale,
      angle: 0.02,
      vel: 0.05,
      down: -1,
    });
    this.audio.wood("crack", base);
  }

  update(dt: number) {
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i]!;
      if (f.down < 0) {
        f.vel += (0.5 + 3.4 * Math.sin(f.angle)) * dt;
        f.angle += f.vel * dt;
        if (f.angle >= REST) this.land(f);
      } else {
        f.down += dt;
        // A small bounce, then rest, then sink away.
        const bounce = Math.max(0, Math.sin(f.down * 9) * Math.exp(-f.down * 5)) * 0.08;
        f.angle = REST - bounce;
        if (f.down > 3) f.root.position.y -= dt * 0.5 * Math.min(1, f.down - 3);
        if (f.down > 7) {
          this.group.remove(f.root);
          for (const p of f.pools) p.mesh.dispose();
          this.falling.splice(i, 1);
          continue;
        }
      }
      f.root.quaternion.copy(_q.setFromAxisAngle(f.axis, f.angle));
    }
  }

  private land(f: Falling) {
    f.down = 0;
    f.vel = 0;
    for (let k = 0.3; k <= 1; k += 0.14) {
      _top
        .set(0, f.height * k, 0)
        .applyQuaternion(_q.setFromAxisAngle(f.axis, REST))
        .add(f.root.position);
      this.particles.groundPuff(_top);
    }
    _top
      .set(0, f.height * 0.6, 0)
      .applyQuaternion(_q)
      .add(f.root.position);
    this.audio.wood("fall", _top);
  }
}
