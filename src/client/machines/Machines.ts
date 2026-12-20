import * as THREE from "three";
import type { ZipCable } from "../../shared/cables/zipline";
import { MACHINES } from "../../shared/data/machines";
import { heightOf } from "../../shared/data/ports";
import type { StructureState } from "../../shared/data/structures";
import type { TechState } from "../../shared/data/tech";
import type { CableState, MachineState } from "../../shared/net/protocol";
import { liveCables, type NetworkStats, networkStats, networks } from "../../shared/rules/network";
import { machineGroundY } from "../../shared/rules/placement";
import { machineMaterial } from "../materials/industrialMaterial";
import { CableSites } from "../wires/CableSites";
import { refreshSpans } from "../wires/refreshSpans";
import type { ResourceNodes } from "../world/deposits/ResourceNodes";
import type { Colliders } from "../world/physics/Colliders";
import type { Ground } from "../world/streaming/Ground";
import { hangCable } from "./cableGeometry";
import { standbyFace } from "./faces/standbyFace";
import { machineColliders } from "./footprint";
import { Districts } from "./lod/Districts";
import { selectLights } from "./lod/localLights";
import { MachineLod } from "./lod/machineLod";
import { inScreenRange } from "./MachineScreen";
import { MachineView } from "./MachineView";
import { CABLE_PORTS } from "./machineLibrary";
import { lookOf, networkPower, screenFace } from "./machineStatus";
import { bodyOf } from "./shape/body";

type Placed = { state: MachineState; view: MachineView; lod: MachineLod };
interface Hung {
  state: CableState;
  mesh: THREE.Mesh | null;
  zip?: ZipCable;
  radius?: number;
  recessed?: boolean;
}
const cableMaterial = new THREE.MeshStandardMaterial({ color: "#1b1d22", roughness: 0.7 });
const _a = new THREE.Vector3(),
  _b = new THREE.Vector3();
export class Machines {
  readonly sites = new CableSites();
  readonly group = new THREE.Group();
  private districts = new Districts(this.group);
  readonly placed = new Map<number, Placed>();
  readonly cables = new Map<number, Hung>();
  floors: readonly StructureState[] = [];
  siteRevision = 0;
  private screensIn = 0;
  constructor(
    private readonly ground: Ground,
    private readonly colliders: Colliders,
    private readonly nodes: ResourceNodes,
    private readonly shadowDistance: number,
  ) {}
  *footprints() {
    for (const p of this.placed.values()) yield p.state;
  }
  *zipCables() {
    for (const c of this.cables.values()) if (c.zip) yield c.zip;
  }
  *cableStates() {
    for (const c of this.cables.values()) yield c.state;
  }
  set(list: MachineState[]) {
    for (const m of list) {
      const placed = this.placed.get(m.id) ?? this.create(m);
      if (placed.state.road?.to !== m.road?.to) this.siteRevision++;
      placed.state = m;
    }
    if (this.sites.changed.length) this.refreshSpans([]);
    for (const c of this.cables.values()) if (!c.mesh) this.hang(c);
  }
  remove(id: number) {
    const p = this.placed.get(id);
    if (!p) return;
    this.group.remove(p.view.group);
    this.districts.remove(p.view);
    p.lod.dispose();
    p.view.dispose();
    this.colliders.removeOwner(`machine:${id}`);
    if (p.state.node !== null) this.nodes.setOccupied(p.state.node, false);
    this.placed.delete(id);
    this.sites.remove(id);
    this.siteRevision++;
    this.removeCables(this.cablesOf(id).map((c) => c.id));
    this.refreshSpans([]);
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
  refreshSpans(changed: StructureState[]) {
    refreshSpans(this.cables.values(), changed, this.ground, this.floors, this.sites);
  }
  removeCables(ids: number[]) {
    for (const id of ids) {
      const c = this.cables.get(id);
      if (!c) continue;
      this.unhang(c);
      this.cables.delete(id);
    }
  }
  cablesOf(id: number): CableState[] {
    return [...this.cableStates()].filter((c) => c.a === id || c.b === id);
  }
  networkOf(id: number): { members: MachineState[]; stats: NetworkStats } {
    const open = new Map([...this.placed].map(([k, p]) => [k, p.state]));
    const group = networks(open.keys(), liveCables(open, this.cableStates())).find((g) => g.includes(id)) ?? [id];
    const members = group.map((m) => this.placed.get(m)?.state).filter((m): m is MachineState => !!m);
    return { members, stats: networkStats(members) };
  }
  update(dt: number, research: TechState, eye?: { x: number; z: number }) {
    this.screensIn -= dt;
    const power = this.screensIn <= 0 ? networkPower(this.footprints(), this.cableStates()) : null;
    if (power) {
      this.screensIn = 0.25;
      selectLights(this.placed.values(), eye);
    }
    for (const { state: m, view, lod } of this.placed.values()) {
      const look = lookOf(m, research);
      lod.update(look, dt, eye);
      this.districts.update(view, look, eye);
      if (power && inScreenRange(m, eye))
        view.screen?.show(standbyFace(m, screenFace(m, power.get(m.id) ?? 0, research)), m);
    }
    this.districts.flush(dt);
  }
  port(id: number, out: THREE.Vector3): boolean {
    const p = this.placed.get(id);
    const local = p ? CABLE_PORTS[p.state.type] : null;
    if (!p || !local) return false;
    p.view.group.updateMatrixWorld();
    p.view.group.localToWorld(out.copy(local));
    return true;
  }
  aim(o: THREE.Vector3, d: THREE.Vector3, reach: number): MachineState | null {
    return this.aimHit(o, d, reach)?.machine ?? null;
  }
  aimHit(o: THREE.Vector3, d: THREE.Vector3, reach: number): { machine: MachineState; t: number } | null {
    let best: MachineState | null = null;
    let bestT = reach;
    for (const { state: m } of this.placed.values()) {
      const def = MACHINES[m.type];
      const r = Math.max(def.radius * 0.8, 0.7);
      if (Math.abs(o.x - m.x) > bestT + r || Math.abs(o.z - m.z) > bestT + r) continue;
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
    const view = new MachineView(m.type, machineMaterial(m.hue), undefined, m);
    view.group.position.set(m.x, machineGroundY(m, this.ground), m.z);
    view.group.rotation.y = m.rot;
    this.group.add(view.group);
    const body = bodyOf([...view.meshes.values()], MACHINES[m.type].onWater);
    this.sites.add(m, view.group.position.y, body);
    for (const c of machineColliders(m, view.group.position.y, body)) this.colliders.add(c, `machine:${m.id}`);
    if (m.node !== null) this.nodes.setOccupied(m.node, true);
    const lod = new MachineLod(view, m.id, this.shadowDistance, this.ground, m.y !== undefined);
    const p: Placed = { state: m, view, lod };
    this.placed.set(m.id, p);
    this.siteRevision++;
    return p;
  }
  private hang(c: Hung) {
    if (!this.port(c.state.a, _a) || !this.port(c.state.b, _b)) return;
    const types = [c.state.a, c.state.b].map((id) => this.placed.get(id)?.state.type);
    const towers = types.every((k) => k === "power_tower" || k === "transformer");
    c.recessed = types.every((k) => k === "grid_socket");
    c.radius = towers ? 0.07 : 0.03;
    const { geometry, profile } = hangCable(_a, _b, c.radius, this.ground, this.floors, this.sites, c.recessed);
    c.mesh = new THREE.Mesh(geometry, cableMaterial);
    c.zip = { profile, id: c.state.id, a: c.state.a, b: c.state.b, pa: _a.clone(), pb: _b.clone() };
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
