import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { MACHINES } from "../../shared/data/machines";
import { floorTop } from "../../shared/data/structures";
import type { MachineState } from "../../shared/net/protocol";
import { machineGroundY } from "../../shared/rules/placement";
import { column, isStackable } from "../../shared/stacking/stacks";
import type { Machines } from "../machines/Machines";
import { applyIndustrial } from "../materials/industrialMaterial";
import type { Ground } from "../world/streaming/Ground";

/** Checked this often (s) for supports placed or taken away. */
const CHECK_EVERY = 0.4;
/** A belt support's gantry: its posts this far either side of the belt, and a brace every BRACE m. */
const POST_X = 0.34;
const BRACE = 2;

const steel = applyIndustrial(new THREE.MeshStandardMaterial({ color: "#7d8691", roughness: 0.42, metalness: 0.75 }));

/**
 * The legs under raised supports (stacking/stacks.ts), down to the support below them or to their ground or
 * foundation: a belt support stands on a gantry (two posts, braced every 2 m), a pipe support on a round column.
 * One merged mesh, rebuilt when supports are placed, raised or taken away.
 */
export class SupportLegs {
  readonly mesh = new THREE.Mesh(new THREE.BufferGeometry(), steel);
  private key = "";
  private checkIn = 0;

  constructor(
    private readonly machines: Machines,
    private readonly ground: Ground,
  ) {
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
  }

  update(dt: number) {
    this.checkIn -= dt;
    if (this.checkIn > 0) return;
    this.checkIn = CHECK_EVERY;
    const all = [...this.machines.footprints()];
    const raised = all.filter((m) => isStackable(m.type) && m.y !== undefined);
    const key = raised.map((m) => `${m.id}:${m.y}`).join(",");
    if (key === this.key) return;
    this.key = key;
    const parts = raised.flatMap((m) => this.legs(m, all));
    this.mesh.geometry.dispose();
    this.mesh.geometry = (parts.length && mergeGeometries(parts)) || new THREE.BufferGeometry();
    for (const g of parts) g.dispose();
  }

  /** The legs of one raised support, from its foot down to whatever it stands on. */
  private legs(m: MachineState, all: MachineState[]): THREE.BufferGeometry[] {
    const y = machineGroundY(m, this.ground);
    const below = column(m, all, this.ground).filter((s) => machineGroundY(s, this.ground) < y - 0.5);
    const under = below.at(-1);
    const bottom = under
      ? machineGroundY(under, this.ground) + MACHINES[under.type].height - 0.05
      : (floorTop(this.machines.floors, m.x, m.z, y - 0.05) ?? this.ground.height(m.x, m.z) - 0.2);
    const h = y + 0.12 - bottom;
    if (h < 0.2) return [];
    const out: THREE.BufferGeometry[] = [];
    const turn = new THREE.Matrix4().makeRotationY(m.rot).setPosition(m.x, 0, m.z);
    const at = (g: THREE.BufferGeometry, x: number, gy: number, z = 0) =>
      out.push(g.translate(x, gy, z).applyMatrix4(turn));
    if (m.type === "pipe_support") {
      at(new THREE.CylinderGeometry(0.12, 0.15, h, 12), 0, bottom + h / 2);
      if (!under) at(new THREE.CylinderGeometry(0.3, 0.34, 0.12, 14), 0, bottom + 0.26);
      return out;
    }
    for (const s of [-1, 1]) {
      at(new THREE.BoxGeometry(0.16, h, 0.2), s * POST_X, bottom + h / 2);
      if (!under) at(new THREE.BoxGeometry(0.34, 0.1, 0.46), s * POST_X, bottom + 0.24);
    }
    for (let b = bottom + 0.9; b < y - 0.3; b += BRACE) {
      at(new THREE.BoxGeometry(POST_X * 2, 0.09, 0.1), 0, b);
      if (b + BRACE * 0.8 > y - 0.1) continue;
      const diag = new THREE.BoxGeometry(0.06, Math.hypot(POST_X * 2, BRACE * 0.8), 0.06);
      at(diag.rotateZ(Math.atan2(POST_X * 2, BRACE * 0.8)), 0, b + BRACE * 0.4);
    }
    return out;
  }
}
