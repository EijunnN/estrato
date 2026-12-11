import * as THREE from "three";
import { WORLD } from "../../../shared/data/constants";
import { mulberry32 } from "../../../shared/util/math";
import type { WorldGen } from "../../../shared/world/worldgen";
import { InstancePool } from "../../render/InstancePool";
import { bindModel } from "../models/modelLibrary";
import { createRockMaterial } from "../rock/rockMaterial";
import { siteDistance, siteVersion } from "../terrain/siteMask";

export function landmarkSites(world: WorldGen) {
  const random = mulberry32(world.seed ^ 0x7a48bd);
  const start = random() * Math.PI * 2;
  const sites: { x: number; y: number; z: number; rot: number; arch: boolean }[] = [];
  for (let i = 0; i < 8; i++) {
    const arch = i % 2 === 0;
    // Disjoint sectors. Orient the span across the sightline from spawn.
    for (let j = 0; j < 80; j++) {
      const a = start + (i * Math.PI) / 4 + (random() - 0.5) * 0.42;
      const r = 195 + random() * 88 + (j > 35 ? 100 : 0);
      const x = r * Math.cos(a),
        z = r * Math.sin(a);
      const y = world.height(x, z);
      if (y < WORLD.SEA_LEVEL + 1 || world.nearDeposit(x, z, 24)) continue;
      if (sites.some((s) => Math.hypot(x - s.x, z - s.z) < 85)) continue;
      const rot = Math.PI / 2 - a + (random() - 0.5) * 0.45;
      const span = arch ? 14 : 6;
      const dx = Math.cos(rot) * span,
        dz = -Math.sin(rot) * span;
      const lo = world.height(x - dx, z - dz),
        hi = world.height(x + dx, z + dz);
      if (Math.max(y, lo, hi) - Math.min(y, lo, hi) > 4 || world.depositsNear(x, z, 25).length) continue;
      sites.push({ x, y: Math.min(lo, hi, y) - 0.2, z, rot, arch });
      break;
    }
  }
  return sites;
}

export class Landmarks {
  readonly group = new THREE.Group();
  private readonly sites;
  private readonly pools: InstancePool[];
  private version = -1;
  private readonly matrix = new THREE.Matrix4();

  constructor(world: WorldGen) {
    this.sites = landmarkSites(world);
    const rock = createRockMaterial({ base: new THREE.Color(0xffffff), veins: 0, baked: true });
    this.pools = ["arch", "monolith"].map((kind) => {
      const pool = new InstancePool(new THREE.BufferGeometry(), rock, 8, false);
      pool.mesh.visible = false;
      bindModel(pool, `${kind}_0_lod0`);
      this.group.add(pool.mesh);
      return pool;
    });
  }
  update() {
    if (this.version === siteVersion) return;
    this.version = siteVersion;
    for (const pool of this.pools) pool.reset();
    for (const s of this.sites) {
      if (siteDistance(s.x, s.z, 25) < 25) continue;
      const pool = this.pools[s.arch ? 0 : 1]!;
      pool.mesh.setMatrixAt(pool.count++, this.matrix.makeRotationY(s.rot).setPosition(s.x, s.y, s.z));
    }
    for (const pool of this.pools) pool.commit();
  }
}
