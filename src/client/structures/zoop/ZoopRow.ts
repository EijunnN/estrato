import * as THREE from "three";
import type { StructureType } from "../../../shared/data/structures";
import { type Aim, planRow, type RowPiece, type RowQuery, rowAims, ZOOP_MAX } from "../../../shared/structures/zoop";
import type { WorldGen } from "../../../shared/world/worldgen";
import { createHoloMaterial } from "../../holo/holoMaterial";

const OK = new THREE.Color("#5dffa8");
const BAD = new THREE.Color("#ff5040");

/** A planned row: each piece's aim and where it snaps, and how many lead pieces can go (in stock, nothing in the way). */
export interface RowPlan {
  aims: Aim[];
  pieces: RowPiece[];
  ok: number;
}

/**
 * Zoop (building in rows): once the first piece is anchored, the row runs toward where the player aims, 1 to 10
 * pieces, each snapped against the one before it exactly as the server will (shared/structures/zoop.ts). Every
 * piece shows as a hologram: green if it can go with what the player carries, red from the first that cannot.
 */
export class ZoopRow {
  readonly group = new THREE.Group();
  /** Row mode on (Z): the next click anchors a row instead of placing a piece. */
  enabled = false;
  /** The row's first piece, where it snapped (null until anchored). */
  anchor: Aim | null = null;
  private readonly ok = createHoloMaterial(OK, { opacity: 0.75 });
  private readonly bad = createHoloMaterial(BAD, { opacity: 0.6 });
  private readonly ghosts: THREE.Mesh[] = [];

  constructor(private readonly world: WorldGen) {
    for (let i = 0; i < ZOOP_MAX; i++) {
      const g = new THREE.Mesh(undefined, this.ok);
      g.visible = false;
      this.ghosts.push(g);
      this.group.add(g);
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    this.cancel();
  }

  cancel() {
    this.anchor = null;
    for (const g of this.ghosts) g.visible = false;
  }

  /** Plan the row from the anchor toward `to` and show its holograms (`up`: a wall row stacks upward). */
  show(
    type: StructureType,
    geometry: THREE.BufferGeometry,
    to: { x: number; y: number; z: number },
    up: boolean,
    q: Omit<RowQuery, "type" | "aims">,
    time: number,
  ): RowPlan {
    const aims = this.anchor ? rowAims(type, this.anchor, to, up) : [];
    const plan = planRow(this.world, { type, aims, ...q });
    for (const m of [this.ok, this.bad]) m.uniforms.uTime!.value = time;
    this.ghosts.forEach((g, i) => {
      const at = plan.pieces[i]?.at;
      g.visible = !!at;
      if (!at) return;
      g.geometry = geometry;
      g.material = at.ok ? this.ok : this.bad;
      g.position.set(at.x, at.y + 0.01, at.z);
      g.rotation.y = at.rot;
    });
    return { aims, ...plan };
  }
}
