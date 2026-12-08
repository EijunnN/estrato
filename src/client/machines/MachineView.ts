import * as THREE from "three";
import type { MachineType } from "../../shared/data/machines";
import { damp } from "../../shared/util/math";
import { MACHINE_ANCHORS, MACHINE_PARTS, type MachinePart, machineGeometry } from "./machineLibrary";

/** What a machine is doing, as far as its looks are concerned. */
export interface MachineLook {
  /** Running (drilling / burning). */
  working: boolean;
  /** Has power (extractors) or fuel (generators). */
  powered: boolean;
  /** Storage fill 0..1 (ore for extractors, fuel for generators). */
  fill: number;
  /** Share of the output being drawn 0..1 (generators). */
  load: number;
}

const STATUS = {
  working: new THREE.Color("#5dff8a"),
  idle: new THREE.Color("#ffb43a"),
  off: new THREE.Color("#ff4a3a"),
};

/**
 * One machine's meshes with its animated parts: the extractor's auger spins and
 * its clamp bobs, the beacon shows status, the hopper window shows the ore
 * level; the generator's flywheel turns, its firebox glows with the burn and its
 * coils with the load; the pole's lamp shows whether its line is live. `override` swaps every surface for one material (build
 * ghosts and wrist-menu holograms).
 */
export class MachineView {
  readonly group = new THREE.Group();
  private readonly meshes = new Map<MachinePart, THREE.Mesh>();
  private readonly lamp = new THREE.MeshStandardMaterial({ color: "#111", emissive: "#ffffff", roughness: 0.3 });
  private readonly glow = new THREE.MeshStandardMaterial({ color: "#111", emissive: "#ff7a26", roughness: 0.5 });
  private readonly own: THREE.Material[] = [this.lamp, this.glow];
  private spin = 0;
  private speed = 0;
  private heat = 0;
  private time = Math.random() * 10;

  constructor(
    readonly type: MachineType,
    body: THREE.Material,
    override?: THREE.Material,
  ) {
    for (const name of MACHINE_PARTS[type]) {
      const status =
        name === "extractor_beacon" || name === "extractor_fill" || name === "generator_coils" || name === "pole_lamp";
      const fire = name === "generator_fire";
      const material = override ?? (status ? this.lamp : fire ? this.glow : body);
      const mesh = new THREE.Mesh(machineGeometry(name), material);
      if (!override) mesh.castShadow = mesh.receiveShadow = !status && !fire;
      this.meshes.set(name, mesh);
      this.group.add(mesh);
    }
    if (type === "extractor") {
      const fill = this.part("extractor_fill");
      fill.position.y = MACHINE_ANCHORS.extractorFillY;
      fill.material =
        override ?? this.mine(new THREE.MeshStandardMaterial({ color: "#111", emissive: "#ff9a3a", roughness: 0.4 }));
    } else if (type === "generator") {
      this.part("generator_flywheel").position.copy(MACHINE_ANCHORS.generatorFlywheel);
      if (!override)
        this.part("generator_coils").material = this.mine(
          new THREE.MeshStandardMaterial({ color: "#111", emissive: "#4fd8ff" }),
        );
    }
    this.apply({ working: false, powered: false, fill: 0, load: 0 }, 1);
  }

  /** Animate toward `look`. */
  apply(look: MachineLook, dt: number) {
    this.time += dt;
    this.speed = damp(this.speed, look.working ? 1 : 0, 1.6, dt);
    this.heat = damp(this.heat, look.working ? 0.75 + 0.25 * look.load : look.powered ? 0.15 : 0, 2, dt);
    this.spin += this.speed * dt;
    if (this.type === "extractor") {
      this.part("extractor_drill").rotation.y = this.spin * 7;
      this.part("extractor_head").position.y = Math.sin(this.spin * 9) * 0.06 * this.speed;
      this.part("extractor_fill").scale.y = Math.max(0.001, Math.min(1, look.fill));
      const c = look.working ? STATUS.working : look.powered ? STATUS.idle : STATUS.off;
      const blink = look.working || Math.sin(this.time * 5) > 0;
      this.lamp.emissive.copy(c);
      this.lamp.emissiveIntensity = blink ? 3 : 0.4;
    } else if (this.type === "pole") {
      // Green while the line carries power, dim amber with fuel but no load, dark when dead.
      this.lamp.emissive.copy(look.working ? STATUS.working : look.powered ? STATUS.idle : STATUS.off);
      this.lamp.emissiveIntensity = look.working ? 3.2 : look.powered ? 1.6 : 0.25;
    } else {
      this.part("generator_flywheel").rotation.z = -this.spin * 9;
      const flicker = 0.85 + 0.15 * Math.sin(this.time * 17) * Math.sin(this.time * 7.3);
      this.glow.emissiveIntensity = this.heat * 4 * flicker;
      const coils = this.part("generator_coils").material;
      if (coils instanceof THREE.MeshStandardMaterial && coils !== this.lamp)
        coils.emissiveIntensity = 0.3 + 2.5 * look.load * this.speed;
    }
  }

  /** Free per-view materials (geometry and the body/override materials are shared). */
  dispose() {
    for (const m of this.own) m.dispose();
  }

  private mine<T extends THREE.Material>(m: T): T {
    this.own.push(m);
    return m;
  }

  private part(name: MachinePart): THREE.Mesh {
    const m = this.meshes.get(name);
    if (!m) throw new Error(`${this.type} has no part ${name}`);
    return m;
  }
}
