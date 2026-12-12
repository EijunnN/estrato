import * as THREE from "three";
import { MACHINES, type MachineType } from "../../shared/data/machines";
import type { JobPiece, RobotJob } from "../../shared/robots/robots";
import { MachineView } from "../machines/MachineView";
import { STRUCTURE_MESHES, type StructurePart, structureGeometry } from "../structures/structureLibrary";

const marker = new THREE.OctahedronGeometry(0.32);
const isMachine = (type: string): type is MachineType => Object.hasOwn(MACHINES, type);
const isStructure = (type: string): type is StructurePart => Object.hasOwn(STRUCTURE_MESHES, type);

interface Site {
  root: THREE.Group;
  pieces: Array<THREE.Object3D | null>;
  views: MachineView[];
}

/**
 * What the mini-drones still have to do, for every player: each piece of a robot job as a hologram where it will
 * stand (cyan: to build; a red marker: to take down), gone the moment a bot finishes it.
 */
export class JobGhosts {
  readonly group = new THREE.Group();
  private readonly look = { transparent: true, depthWrite: false };
  private readonly build = new THREE.MeshBasicMaterial({ ...this.look, color: 0x3cfaff, opacity: 0.3 });
  private readonly down = new THREE.MeshBasicMaterial({ ...this.look, color: 0xff5a3c, opacity: 0.8 });
  private readonly jobs = new Map<number, Site>();
  private time = 0;

  /** Jobs as the server lists them (new ones appear; pieces done or failed go). */
  set(list: RobotJob[]) {
    for (const j of list) {
      if (!this.jobs.has(j.id)) this.add(j);
      for (const i of [...j.done, ...j.failed]) this.piece(j.id, i);
    }
  }

  piece(job: number, i: number) {
    const site = this.jobs.get(job);
    const o = site?.pieces[i];
    if (!site || !o) return;
    site.root.remove(o);
    site.pieces[i] = null;
  }

  end(job: number) {
    const site = this.jobs.get(job);
    if (!site) return;
    this.group.remove(site.root);
    for (const v of site.views) v.dispose();
    this.jobs.delete(job);
  }

  update(dt: number) {
    this.time += dt;
    this.build.opacity = 0.26 + 0.1 * Math.sin(this.time * 3);
    this.down.opacity = 0.6 + 0.3 * Math.sin(this.time * 5);
  }

  private add(job: RobotJob) {
    const site: Site = { root: new THREE.Group(), pieces: [], views: [] };
    for (const p of job.pieces) site.pieces.push(this.ghost(p, site));
    for (const o of site.pieces) if (o) site.root.add(o);
    this.group.add(site.root);
    this.jobs.set(job.id, site);
  }

  private ghost(p: JobPiece, site: Site): THREE.Object3D {
    let o: THREE.Object3D;
    let lift = 0;
    if (p.k === "m" && isMachine(p.type)) {
      const view = new MachineView(p.type, this.build, this.build);
      site.views.push(view);
      o = view.group;
    } else if (p.k === "s" && isStructure(p.type)) o = new THREE.Mesh(structureGeometry(p.type), this.build);
    else {
      o = new THREE.Mesh(marker, p.k === "x" ? this.down : this.build);
      lift = p.k === "x" ? 1.4 : 0.5;
    }
    o.position.set(p.x, p.y + lift, p.z);
    o.rotation.y = p.rot;
    return o;
  }
}
