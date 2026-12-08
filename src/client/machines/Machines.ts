import * as THREE from "three";
import { MACHINES } from "../../shared/data/machines";
import type { MachineState } from "../../shared/net/protocol";
import { createSuitMaterial } from "../character/suitMaterial";
import type { ResourceNodes } from "../world/deposits/ResourceNodes";
import type { Colliders } from "../world/physics/Colliders";
import type { Ground } from "../world/streaming/Ground";
import { MachineView } from "./MachineView";
import { MACHINE_ANCHORS } from "./machineLibrary";

interface Placed {
  state: MachineState;
  view: MachineView;
  body: THREE.Material;
  cable: THREE.Mesh | null;
  cableTo: number | null;
}

const cableMaterial = new THREE.MeshStandardMaterial({ color: "#1b1d22", roughness: 0.7 });
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

/**
 * Machines standing in the world (server state): their models with animated
 * parts, trunk-like colliders, and a sagging power cable from each extractor to
 * the generator feeding it.
 */
export class Machines {
  readonly group = new THREE.Group();
  readonly placed = new Map<number, Placed>();

  constructor(
    private readonly ground: Ground,
    private readonly colliders: Colliders,
    private readonly nodes: ResourceNodes,
  ) {}

  /** Footprints for placement checks. */
  *footprints() {
    for (const p of this.placed.values()) yield p.state;
  }

  set(list: MachineState[]) {
    for (const m of list) {
      let p = this.placed.get(m.id);
      if (!p) p = this.create(m);
      p.state = m;
    }
    for (const p of this.placed.values()) this.cable(p);
  }

  remove(id: number) {
    const p = this.placed.get(id);
    if (!p) return;
    this.group.remove(p.view.group);
    if (p.cable) this.group.remove(p.cable);
    p.cable?.geometry.dispose();
    p.view.dispose();
    p.body.dispose();
    this.colliders.removeOwner(`machine:${id}`);
    if (p.state.node !== null) this.nodes.setOccupied(p.state.node, false);
    this.placed.delete(id);
    for (const o of this.placed.values()) this.cable(o);
  }

  update(dt: number) {
    for (const { state: m, view } of this.placed.values()) {
      const def = MACHINES[m.type];
      const fuel = Object.values(m.fuel).reduce((n, v) => n + (v ?? 0), 0);
      const fill = m.type === "extractor" ? m.stored / def.capacity : fuel / def.capacity;
      view.apply({ working: m.working, powered: m.powered, fill, load: m.load }, dt);
    }
  }

  /** Machine whose body the ray hits within `reach` (vertical cylinder test). */
  aim(o: THREE.Vector3, d: THREE.Vector3, reach: number): MachineState | null {
    let best: MachineState | null = null;
    let bestT = reach;
    for (const { state: m } of this.placed.values()) {
      const def = MACHINES[m.type];
      const r = def.radius * 0.8;
      const y0 = this.ground.height(m.x, m.z);
      for (let t = 0; t <= bestT; t += 0.15) {
        const x = o.x + d.x * t - m.x;
        const z = o.z + d.z * t - m.z;
        const y = o.y + d.y * t;
        if (x * x + z * z < r * r && y > y0 - 0.2 && y < y0 + def.height) {
          bestT = t;
          best = m;
          break;
        }
      }
    }
    return best;
  }

  private create(m: MachineState): Placed {
    const body = createSuitMaterial(m.hue, false);
    const view = new MachineView(m.type, body);
    view.group.position.set(m.x, this.ground.height(m.x, m.z), m.z);
    view.group.rotation.y = m.rot;
    this.group.add(view.group);
    const def = MACHINES[m.type];
    const y = view.group.position.y;
    this.colliders.add(
      { x: m.x, z: m.z, radius: def.radius * 0.62, bottom: y - 1, top: y + def.height },
      `machine:${m.id}`,
    );
    if (m.node !== null) this.nodes.setOccupied(m.node, true);
    const p: Placed = { state: m, view, body, cable: null, cableTo: null };
    this.placed.set(m.id, p);
    return p;
  }

  /** (Re)hang the cable from this extractor to its generator. */
  private cable(p: Placed) {
    const to = p.state.type === "extractor" ? p.state.link : null;
    const gen = to === null ? undefined : this.placed.get(to);
    if (to === p.cableTo && (p.cable !== null) === !!gen) return;
    if (p.cable) {
      this.group.remove(p.cable);
      p.cable.geometry.dispose();
      p.cable = null;
    }
    p.cableTo = to;
    if (!gen) return;
    p.view.group.updateMatrixWorld();
    gen.view.group.updateMatrixWorld();
    p.view.group.localToWorld(_a.copy(MACHINE_ANCHORS.extractorPort));
    gen.view.group.localToWorld(_b.copy(MACHINE_ANCHORS.generatorPort));
    const sag = 0.25 + _a.distanceTo(_b) * 0.06;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const k = i / 16;
      pts.push(new THREE.Vector3().lerpVectors(_a, _b, k).add(new THREE.Vector3(0, -sag * 4 * k * (1 - k), 0)));
    }
    p.cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.03, 6), cableMaterial);
    p.cable.castShadow = true;
    this.group.add(p.cable);
  }
}
