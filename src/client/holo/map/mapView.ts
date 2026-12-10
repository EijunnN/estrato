/** A rectangle on the hologram canvas (px). */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

/** Narrowest and widest the map shows across its width (m): a factory up close, a whole region with its outposts. */
export const MIN_WIDTH = 100;
export const MAX_WIDTH = 2400;
/** VER COLONIA leaves this much room around what it frames (25 %). */
const FRAME_MARGIN = 1.25;
/** Each wheel step widens (or narrows) the view by this factor. */
const STEP = 1.2;

/**
 * The tactical map's camera: which world point sits at the center of the map
 * rectangle and how many meters fit across it. North (−Z) is up and east (+X)
 * right, like the compass. Zoom eases toward its target while the world point
 * under the cursor stays put.
 */
export class MapView {
  cx = 0;
  cz = 0;
  width = 260;
  private target = 260;
  private anchor: Point | null = null;

  constructor(readonly rect: Rect) {}

  /** Pixels per meter. */
  get scale() {
    return this.rect.w / this.width;
  }

  toScreen(x: number, z: number, out: Point = { x: 0, y: 0 }): Point {
    const s = this.scale;
    out.x = this.rect.x + this.rect.w / 2 + (x - this.cx) * s;
    out.y = this.rect.y + this.rect.h / 2 + (z - this.cz) * s;
    return out;
  }

  /** World (x, z) under a canvas pixel; `y` of the result holds z. */
  toWorld(sx: number, sy: number, out: Point = { x: 0, y: 0 }): Point {
    const s = this.scale;
    out.x = this.cx + (sx - this.rect.x - this.rect.w / 2) / s;
    out.y = this.cz + (sy - this.rect.y - this.rect.h / 2) / s;
    return out;
  }

  contains(sx: number, sy: number) {
    const r = this.rect;
    return sx >= r.x && sx <= r.x + r.w && sy >= r.y && sy <= r.y + r.h;
  }

  /** Drag the map by a cursor movement (px): the ground follows the cursor. */
  pan(dx: number, dy: number) {
    this.cx -= dx / this.scale;
    this.cz -= dy / this.scale;
  }

  centerOn(x: number, z: number) {
    this.cx = x;
    this.cz = z;
  }

  /** Center on a world box and zoom (eased by `update`) until it fits with a margin, within MIN_WIDTH..MAX_WIDTH. */
  frame(x0: number, z0: number, x1: number, z1: number) {
    this.centerOn((x0 + x1) / 2, (z0 + z1) / 2);
    const across = Math.max(x1 - x0, ((z1 - z0) * this.rect.w) / this.rect.h) * FRAME_MARGIN;
    this.target = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, across));
    this.anchor = null;
  }

  /** Wheel steps (+ = out) around a canvas pixel; eased by `update`. */
  zoomAt(steps: number, sx: number, sy: number) {
    this.target = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, this.target * STEP ** steps));
    this.anchor = { x: sx, y: sy };
  }

  /** Ease the zoom toward its target; true while it is still moving. */
  update(dt: number): boolean {
    if (this.width === this.target) return false;
    const a = this.anchor ?? { x: this.rect.x + this.rect.w / 2, y: this.rect.y + this.rect.h / 2 };
    const before = this.toWorld(a.x, a.y);
    const next = this.width + (this.target - this.width) * (1 - Math.exp(-dt * 14));
    this.width = Math.abs(next - this.target) < 0.01 ? this.target : next;
    const after = this.toWorld(a.x, a.y);
    this.cx += before.x - after.x;
    this.cz += before.y - after.y;
    return true;
  }

  /** Every 'size'-meter tile the view overlaps, as [tx, tz] index pairs. */
  tiles(size: number): Array<[number, number]> {
    const a = this.toWorld(this.rect.x, this.rect.y);
    const b = this.toWorld(this.rect.x + this.rect.w, this.rect.y + this.rect.h);
    const out: Array<[number, number]> = [];
    for (let tz = Math.floor(a.y / size); tz <= Math.floor(b.y / size); tz++)
      for (let tx = Math.floor(a.x / size); tx <= Math.floor(b.x / size); tx++) out.push([tx, tz]);
    return out;
  }
}
