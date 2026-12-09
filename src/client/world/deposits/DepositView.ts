import * as THREE from "three";
import { RESOURCE_NODES } from "../../../shared/data/resources";
import { damp } from "../../../shared/util/math";
import { depositRadius, type ResourceNodeSpawn } from "../../../shared/world/worldgen";
import {
  createCrystalDepthMaterial,
  createCrystalMaterial,
  createRockMaterial,
  type RockUniforms,
} from "../rock/rockMaterial";

/** One rendered deposit: ore crust + crystals, with hit/highlight/depletion feedback. */
export class ResourceNodeView {
  readonly group = new THREE.Group();
  readonly uniforms: RockUniforms = {
    uFlash: { value: 0 },
    uHighlight: { value: 0 },
    uFill: { value: 1 },
    uTime: { value: 0 },
  };
  readonly capacity: number;
  readonly radius: number;
  amount: number;
  private shake = 0;
  private highlightTarget = 0;
  private readonly crystals: THREE.Mesh;
  readonly pickMeshes: THREE.Mesh[] = [];

  constructor(
    readonly spawn: ResourceNodeSpawn,
    crustGeo: THREE.BufferGeometry,
    crystalGeo: THREE.BufferGeometry,
  ) {
    const def = RESOURCE_NODES[spawn.type];
    this.capacity = def.capacity;
    this.amount = def.capacity;
    this.radius = depositRadius(spawn);

    // Ferrite: rusty crust with glowing veins. Coal: dark slate, no glow (its sheen is on the blocks).
    // Copper: near-black basalt threaded with faint malachite-green veins. Titanium: dark slate with violet veins.
    // Uranium: dark rock with glowing green veins.
    const look = {
      ferrite: { base: new THREE.Color("#4d3c33"), veins: 1.4 },
      coal: { base: new THREE.Color("#565b63"), veins: 0 },
      copper: { base: new THREE.Color("#33383a"), veins: 0.75, veinColor: new THREE.Color("#1c9e70") },
      titanium: { base: new THREE.Color("#3a3946"), veins: 0.9, veinColor: new THREE.Color("#a58cff") },
      uranium: { base: new THREE.Color("#2c332c"), veins: 1.2, veinColor: new THREE.Color("#5cff6a") },
    }[spawn.type];
    const crust = new THREE.Mesh(crustGeo, createRockMaterial(look, this.uniforms));
    crust.receiveShadow = true;
    crust.castShadow = false;
    this.crystals = new THREE.Mesh(crystalGeo, createCrystalMaterial(this.uniforms, spawn.type));
    this.crystals.customDepthMaterial = createCrystalDepthMaterial(this.uniforms);
    this.crystals.castShadow = true;
    this.crystals.receiveShadow = true;
    this.group.add(crust, this.crystals);
    this.pickMeshes.push(crust, this.crystals);
    for (const m of this.pickMeshes) m.userData.node = this;

    this.group.position.set(spawn.x, spawn.y, spawn.z);
    this.group.rotation.y = spawn.rotY;
    this.group.scale.set(spawn.scale, 1, spawn.scale);
  }

  get id() {
    return this.spawn.id;
  }

  get fill() {
    return this.amount / this.capacity;
  }

  /** Visual center for effects. */
  center(out: THREE.Vector3) {
    return out.set(this.spawn.x, this.spawn.y + 0.25, this.spawn.z);
  }

  dispose() {
    for (const m of this.pickMeshes) (m.material as THREE.Material).dispose();
    this.crystals.customDepthMaterial?.dispose();
  }

  /** An extractor stands on it: its drill replaces the crystals. */
  setOccupied(on: boolean) {
    this.crystals.visible = !on;
  }

  setHighlighted(on: boolean) {
    this.highlightTarget = on ? 1 : 0;
  }

  onHit(ok: boolean) {
    this.uniforms.uFlash.value = ok ? 1 : 0.4;
    this.shake = ok ? 1 : 0.5;
  }

  update(dt: number, time: number) {
    const u = this.uniforms;
    u.uTime.value = time;
    u.uFill.value = damp(u.uFill.value, this.fill, 6, dt);
    u.uFlash.value = damp(u.uFlash.value, 0, 7, dt);
    u.uHighlight.value = damp(u.uHighlight.value, this.highlightTarget, 12, dt);
    if (this.shake > 0.001) {
      this.shake = damp(this.shake, 0, 9, dt);
      const s = this.shake * 0.03;
      this.crystals.position.set(Math.sin(time * 71) * s, 0, Math.cos(time * 63) * s);
    }
  }
}
