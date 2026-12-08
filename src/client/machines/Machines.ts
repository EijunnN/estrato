import * as THREE from "three";
import { MACHINES, type MachineType } from "../../shared/data/machines";
import type { CableState, Inventory, MachineState } from "../../shared/net/protocol";
import { type NetworkStats, networkStats, networks } from "../../shared/rules/network";
import { createSuitMaterial } from "../character/suitMaterial";
import type { ResourceNodes } from "../world/deposits/ResourceNodes";
import type { Colliders } from "../world/physics/Colliders";
import type { Ground } from "../world/streaming/Ground";
import { hangCable } from "./cableGeometry";
import { footprint } from "./footprint";
import { MachineView } from "./MachineView";
import { MACHINE_ANCHORS } from "./machineLibrary";

interface Placed {
  state: MachineState;
  view: MachineView;
  body: THREE.Material;
}

interface Hung {
  state: CableState;
  mesh: THREE.Mesh | null;
}

const cableMaterial = new THREE.MeshStandardMaterial({ color: "#1b1d22", roughness: 0.7 });
/** Where cables land on each machine (storage takes none). */
const PORTS: Record<MachineType, THREE.Vector3 | null> = {
  extractor: MACHINE_ANCHORS.extractorPort,
  generator: MACHINE_ANCHORS.generatorPort,
  pole: MACHINE_ANCHORS.polePort,
  smelter: MACHINE_ANCHORS.smelterPort,
  storage: null,
};
const units = (inv: Inventory) => Object.values(inv).reduce((n, v) => n + (v ?? 0), 0);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

/**
 * Machines standing in the world (server state): their models with animated
 * parts, trunk-like colliders, and the sagging power cables players ran
 * between them (whatever cables join is one power network).
 */
export class Machines {
  readonly group = new THREE.Group();
  readonly placed = new Map<number, Placed>();
  readonly cables = new Map<number, Hung>();

  constructor(
    private readonly ground: Ground,
    private readonly colliders: Colliders,
    private readonly nodes: ResourceNodes,
  ) {}

  /** Footprints for placement checks. */
  *footprints() {
    for (const p of this.placed.values()) yield p.state;
  }

  *cableStates() {
    for (const c of this.cables.values()) yield c.state;
  }

  set(list: MachineState[]) {
    for (const m of list) {
      const p = this.placed.get(m.id) ?? this.create(m);
      p.state = m;
    }
    for (const c of this.cables.values()) if (!c.mesh) this.hang(c);
  }

  remove(id: number) {
    const p = this.placed.get(id);
    if (!p) return;
    this.group.remove(p.view.group);
    p.view.dispose();
    p.body.dispose();
    this.colliders.removeOwner(`machine:${id}`);
    if (p.state.node !== null) this.nodes.setOccupied(p.state.node, false);
    this.placed.delete(id);
    this.removeCables(this.cablesOf(id).map((c) => c.id));
  }

  setCables(list: CableState[]) {
    for (const state of list) {
      const old = this.cables.get(state.id);
      if (old) this.unhang(old);
      const c: Hung = { state, mesh: null };
      this.cables.set(state.id, c);
      this.hang(c);
    }
  }

  removeCables(ids: number[]) {
    for (const id of ids) {
      const c = this.cables.get(id);
      if (!c) continue;
      this.unhang(c);
      this.cables.delete(id);
    }
  }

  /** Cables ending on a machine. */
  cablesOf(id: number): CableState[] {
    return [...this.cableStates()].filter((c) => c.a === id || c.b === id);
  }

  /** The power network a machine belongs to: its members and what they produce and draw. */
  networkOf(id: number): { members: MachineState[]; stats: NetworkStats } {
    const group = networks(this.placed.keys(), this.cableStates()).find((g) => g.includes(id)) ?? [id];
    const members = group.map((m) => this.placed.get(m)?.state).filter((m): m is MachineState => !!m);
    return { members, stats: networkStats(members) };
  }

  update(dt: number) {
    for (const { state: m, view } of this.placed.values()) {
      const def = MACHINES[m.type];
      const held = m.type === "extractor" ? m.stored : units(m.type === "storage" ? m.items : m.fuel);
      const fill = def.capacity <= 0 ? 0 : held / def.capacity;
      view.apply({ working: m.working, powered: m.powered, fill, load: m.load }, dt);
    }
  }

  /** World position of a machine's cable port (false if it is not placed). */
  port(id: number, out: THREE.Vector3): boolean {
    const p = this.placed.get(id);
    const local = p ? PORTS[p.state.type] : null;
    if (!p || !local) return false;
    p.view.group.updateMatrixWorld();
    p.view.group.localToWorld(out.copy(local));
    return true;
  }

  /** Machine whose body the ray hits within `reach` (vertical cylinder test; thin poles count wider). */
  aim(o: THREE.Vector3, d: THREE.Vector3, reach: number): MachineState | null {
    let best: MachineState | null = null;
    let bestT = reach;
    for (const { state: m } of this.placed.values()) {
      const def = MACHINES[m.type];
      const r = Math.max(def.radius * 0.8, 0.7);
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
    const y = view.group.position.y;
    // A box around the model's body, turned with it (three.js rotation.y: local x → (cos, -sin)).
    const f = footprint(m.type);
    const cos = Math.cos(m.rot);
    const sin = Math.sin(m.rot);
    this.colliders.add(
      {
        x: m.x + f.cx * cos + f.cz * sin,
        z: m.z - f.cx * sin + f.cz * cos,
        radius: Math.hypot(f.hx, f.hz),
        bottom: y - 1,
        top: y + MACHINES[m.type].height,
        box: { hx: f.hx, hz: f.hz, cos, sin },
      },
      `machine:${m.id}`,
    );
    if (m.node !== null) this.nodes.setOccupied(m.node, true);
    const p: Placed = { state: m, view, body };
    this.placed.set(m.id, p);
    return p;
  }

  /** Hang a cable between its two ports (waits until both machines are placed). */
  private hang(c: Hung) {
    if (!this.port(c.state.a, _a) || !this.port(c.state.b, _b)) return;
    c.mesh = new THREE.Mesh(hangCable(_a, _b), cableMaterial);
    c.mesh.castShadow = true;
    this.group.add(c.mesh);
  }

  private unhang(c: Hung) {
    if (!c.mesh) return;
    this.group.remove(c.mesh);
    c.mesh.geometry.dispose();
    c.mesh = null;
  }
}
