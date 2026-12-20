/**
 * Static vertical colliders: cylinders (trunks, rocks, deposits) or, with `box`,
 * upright boxes turned about Y (machines, walls, foundations and ramps).
 * Bucketed in a uniform grid for O(1) neighborhood queries; grouped by owner
 * (e.g. a streamed chunk) so they can be removed when that owner unloads.
 */
export interface CylinderCollider {
  /** Center: of the circle, or of the box. */
  x: number;
  z: number;
  /** The circle's radius; for a box, the radius of the circle around it. */
  radius: number;
  bottom: number;
  top: number;
  box?: ColliderBox;
  parts?: () => readonly CylinderCollider[];
  /** A floor to walk on (foundation, ramp): stood on right up to its edges, so floors laid side by side join seamlessly. */
  full?: boolean;
  /** Floating deck with open ends along local Z. */
  boarding?: boolean;
  tread?: boolean;
  /** Angular opening in a circular catwalk for the final flight of stairs. */
  stairwell?: { end: number; arc: number; inner: number };
  ladder?: boolean;
  /** Rises from local -Z to +Z. With finite depth the underside follows the slope too. */
  ramp?: { low: number; high: number; depth?: number };
}

/** A box's half sizes along its own axes and its turn (cos / sin of the yaw, as three.js rotation.y). */
export interface ColliderBox {
  hx: number;
  hz: number;
  cos: number;
  sin: number;
}

const CELL = 8;

export class Colliders {
  private cells = new Map<number, CylinderCollider[]>();
  private owners = new Map<string, CylinderCollider[]>();

  private key(cx: number, cz: number) {
    return cx * 131072 + cz;
  }

  private cellsOf(c: CylinderCollider, fn: (k: number) => void) {
    const x0 = Math.floor((c.x - c.radius) / CELL),
      x1 = Math.floor((c.x + c.radius) / CELL);
    const z0 = Math.floor((c.z - c.radius) / CELL),
      z1 = Math.floor((c.z + c.radius) / CELL);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) fn(this.key(cx, cz));
  }

  add(c: CylinderCollider, owner = "static") {
    this.cellsOf(c, (k) => {
      const list = this.cells.get(k) ?? [];
      if (list.length === 0) this.cells.set(k, list);
      list.push(c);
    });
    const owned = this.owners.get(owner) ?? [];
    if (owned.length === 0) this.owners.set(owner, owned);
    owned.push(c);
  }

  /** Remove one collider (e.g. a felled tree's trunk). */
  remove(c: CylinderCollider, owner = "static") {
    this.cellsOf(c, (k) => {
      const cell = this.cells.get(k);
      const i = cell?.indexOf(c) ?? -1;
      if (cell && i >= 0) cell.splice(i, 1);
      if (cell && !cell.length) this.cells.delete(k);
    });
    const owned = this.owners.get(owner);
    const i = owned?.indexOf(c) ?? -1;
    if (owned && i >= 0) owned.splice(i, 1);
  }

  removeOwner(owner: string) {
    const list = this.owners.get(owner);
    if (!list) return;
    const dead = new Set(list);
    for (const c of list) {
      this.cellsOf(c, (k) => {
        const cell = this.cells.get(k);
        if (!cell) return;
        const kept = cell.filter((x) => !dead.has(x));
        if (kept.length) this.cells.set(k, kept);
        else this.cells.delete(k);
      });
    }
    this.owners.delete(owner);
  }

  /** Colliders whose cells overlap the circle (deduplicated). */
  query(x: number, z: number, r: number, out: Set<CylinderCollider>) {
    out.clear();
    const x0 = Math.floor((x - r) / CELL),
      x1 = Math.floor((x + r) / CELL);
    const z0 = Math.floor((z - r) / CELL),
      z1 = Math.floor((z + r) / CELL);
    for (let cx = x0; cx <= x1; cx++)
      for (let cz = z0; cz <= z1; cz++) {
        const list = this.cells.get(this.key(cx, cz));
        if (list) for (const c of list) out.add(c);
      }
    for (const c of out) {
      if (!c.parts) continue;
      out.delete(c);
      if ((x - c.x) ** 2 + (z - c.z) ** 2 > (r + c.radius) ** 2) continue;
      for (const part of c.parts()) if ((x - part.x) ** 2 + (z - part.z) ** 2 <= (r + part.radius) ** 2) out.add(part);
    }
    return out;
  }
}
