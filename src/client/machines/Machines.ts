import * as THREE from "three";
import type { ZipCable } from "../../shared/cables/zipline";
import { MACHINES } from "../../shared/data/machines";
import { heightOf } from "../../shared/data/ports";
import type { StructureState } from "../../shared/data/structures";
import type { TechState } from "../../shared/data/tech";
import type { CableState, MachineState } from "../../shared/net/protocol";
import { type NetworkStats, networkStats, networks } from "../../shared/rules/network";
import { machineGroundY } from "../../shared/rules/placement";
import { machineMaterial } from "../materials/industrialMaterial";
import type { ResourceNodes } from "../world/deposits/ResourceNodes";
import type { Colliders } from "../world/physics/Colliders";
import type { Ground } from "../world/streaming/Ground";
import { hangCable } from "./cableGeometry";
import { standbyFace } from "./faces/standbyFace";
import { machineCollider } from "./footprint";
import { inScreenRange } from "./MachineScreen";
import { MachineView } from "./MachineView";
import { CABLE_PORTS } from "./machineLibrary";
import { lookOf, networkPower, screenFace } from "./machineStatus";

interface Placed {
  state: MachineState;
  view: MachineView;
  body: THREE.Material;
}

interface Hung {
  state: CableState;
  mesh: THREE.Mesh | null;
  /** Where it hangs from, once both ends are placed (the zipline rides between them). */
  zip?: ZipCable;
}

const cableMaterial = new THREE.MeshStandardMaterial({ color: "#1b1d22", roughness: 0.7 });
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

/**
 * Machines standing in the world (server state): their models with animated
 * parts and live displays, box colliders, and the sagging power cables players ran
 * between them (whatever cables join is one power network).
 */
export class Machines {
  readonly group = new THREE.Group();
  readonly placed = new Map<number, Placed>();
  readonly cables = new Map<number, Hung>();
  /** The foundations, ramps and walls machines may stand on (kept current by Structures), for placement checks. */
  floors: readonly StructureState[] = [];
  private screensIn = 0;

  constructor(
    private readonly ground: Ground,
    private readonly colliders: Colliders,
    private readonly nodes: ResourceNodes,
  ) {}

  /** Footprints for placement checks. */
  *footprints() {
    for (const p of this.placed.values()) yield p.state;
  }

  /** Hung cables as the zipline rides them. */
  *zipCables() {
    for (const c of this.cables.values()) if (c.zip) yield c.zip;
  }

  *cableStates() {
    for (const c of this.cables.values()) yield c.state;
  }

  set(list: MachineState[]) {
    for (const m of list) (this.placed.get(m.id) ?? this.create(m)).state = m;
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

  /** Animate the models; 4×/s refresh the displays near `eye` (inScreenRange; each redraws only if its text changed). */
  update(dt: number, research: TechState, eye?: { x: number; z: number }) {
    this.screensIn -= dt;
    const power = this.screensIn <= 0 ? networkPower(this.footprints(), this.cableStates()) : null;
    if (power) this.screensIn = 0.25;
    for (const { state: m, view } of this.placed.values()) {
      view.apply(lookOf(m, research), dt);
      if (power && inScreenRange(m, eye))
        view.screen?.show(standbyFace(m, screenFace(m, power.get(m.id) ?? 0, research)), m);
    }
  }

  /** World position of a machine's cable port (false if it is not placed). */
  port(id: number, out: THREE.Vector3): boolean {
    const p = this.placed.get(id);
    const local = p ? CABLE_PORTS[p.state.type] : null;
    if (!p || !local) return false;
    p.view.group.updateMatrixWorld();
    p.view.group.localToWorld(out.copy(local));
    return true;
  }

  /** Machine whose body the ray hits within `reach` (vertical cylinder test; thin poles count wider). */
  aim(o: THREE.Vector3, d: THREE.Vector3, reach: number): MachineState | null {
    return this.aimHit(o, d, reach)?.machine ?? null;
  }

  /** As `aim`, with how far along the ray it is hit. */
  aimHit(o: THREE.Vector3, d: THREE.Vector3, reach: number): { machine: MachineState; t: number } | null {
    let best: MachineState | null = null;
    let bestT = reach;
    for (const { state: m } of this.placed.values()) {
      const def = MACHINES[m.type];
      const r = Math.max(def.radius * 0.8, 0.7);
      const y0 = machineGroundY(m, this.ground);
      for (let t = 0; t <= bestT; t += 0.15) {
        const x = o.x + d.x * t - m.x;
        const z = o.z + d.z * t - m.z;
        const y = o.y + d.y * t;
        if (x * x + z * z < r * r && y > y0 - 0.2 && y < y0 + heightOf(m)) {
          bestT = t;
          best = m;
          break;
        }
      }
    }
    return best && { machine: best, t: bestT };
  }

  private create(m: MachineState): Placed {
    const body = machineMaterial(m.hue);
    const view = new MachineView(m.type, body, undefined, m);
    view.group.position.set(m.x, machineGroundY(m, this.ground), m.z);
    view.group.rotation.y = m.rot;
    this.group.add(view.group);
    this.colliders.add(machineCollider(m, view.group.position.y), `machine:${m.id}`);
    if (m.node !== null) this.nodes.setOccupied(m.node, true);
    const p: Placed = { state: m, view, body };
    this.placed.set(m.id, p);
    return p;
  }

  /** Hang a cable between its two ports (waits until both machines are placed). */
  private hang(c: Hung) {
    if (!this.port(c.state.a, _a) || !this.port(c.state.b, _b)) return;
    const towers = [c.state.a, c.state.b].every((id) => this.placed.get(id)?.state.type === "power_tower");
    c.mesh = new THREE.Mesh(hangCable(_a, _b, towers ? 0.07 : 0.03), cableMaterial);
    c.zip = { id: c.state.id, a: c.state.a, b: c.state.b, pa: _a.clone(), pb: _b.clone() };
    c.mesh.castShadow = true;
    this.group.add(c.mesh);
  }

  private unhang(c: Hung) {
    if (!c.mesh) return;
    this.group.remove(c.mesh);
    c.mesh.geometry.dispose();
    c.mesh = null;
    c.zip = undefined;
  }
}
