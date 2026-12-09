import { C, type HoloUI } from "../../HoloUI";

/** A list's window on the canvas (px). */
export interface ListBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The scrollbar's width, and its ▲ / ▼ buttons' height. */
export const BAR_W = 20;
const BTN_H = 24;

/**
 * A vertical list that shows `visible` of its `rows` from `first` on: the wheel over its box and its ▲ / ▼ buttons
 * step it a row at a time, always kept in range. It goes back to the top when what it lists changes (`key`: the
 * category, the search...), and stays in range when rows come and go (items used up).
 */
export class ScrollList {
  first = 0;
  private key = "";
  private rows = 0;
  private visible = 0;

  constructor(
    readonly id: string,
    readonly box: ListBox,
  ) {}

  /** Size it for this draw; returns the first row to show. */
  fit(key: string, rows: number, visible: number): number {
    if (key !== this.key) [this.key, this.first] = [key, 0];
    [this.rows, this.visible] = [rows, visible];
    this.first = Math.max(0, Math.min(this.first, this.max));
    return this.first;
  }

  get max() {
    return Math.max(0, this.rows - this.visible);
  }

  /** Whether some rows are out of view. */
  get scrolls() {
    return this.rows > this.visible;
  }

  /** Move by `d` rows (+ = down); true if it moved. */
  step(d: number): boolean {
    const before = this.first;
    this.first = Math.max(0, Math.min(this.first + d, this.max));
    return this.first !== before;
  }

  /** The wheel (+ = down) with the cursor over the list: scroll it; true if it moved. */
  wheel(p: { x: number; y: number; wheel: number }): boolean {
    const b = this.box;
    const over = p.x >= b.x && p.x <= b.x + b.w + BAR_W + 8 && p.y >= b.y && p.y <= b.y + b.h;
    return !!p.wheel && over && this.step(p.wheel);
  }

  /** A click on its ▲ / ▼ (ids `<id>:up` / `<id>:down`): scroll; true if the click was one of them. */
  click(id: string): boolean {
    if (id === `${this.id}:up`) this.step(-1);
    else if (id === `${this.id}:down`) this.step(1);
    else return false;
    return true;
  }

  /** The bar beside the list (▲, track with its thumb, ▼); nothing while every row fits. */
  draw(ui: HoloUI) {
    if (!this.scrolls) return;
    const { y, h } = this.box;
    const x = this.box.x + this.box.w + 6;
    this.button(ui, "up", "▲", x, y, this.first > 0);
    this.button(ui, "down", "▼", x, y + h - BTN_H, this.first < this.max);
    const ty = y + BTN_H + 4;
    const th = h - 2 * (BTN_H + 4);
    ui.fill(x + BAR_W / 2 - 2, ty, 4, th, "rgba(79,224,255,0.1)");
    const knob = Math.max(24, (th * this.visible) / this.rows);
    const ky = ty + ((th - knob) * this.first) / (this.max || 1);
    ui.fill(x + BAR_W / 2 - 3, ky, 6, knob, C.cyan);
  }

  private button(ui: HoloUI, dir: "up" | "down", glyph: string, x: number, y: number, live: boolean) {
    const hot = ui.region(`${this.id}:${dir}`, x, y, BAR_W, BTN_H) && live;
    ui.fill(x, y, BAR_W, BTN_H, hot ? "rgba(79,224,255,0.35)" : "rgba(79,224,255,0.08)");
    ui.stroke(x, y, BAR_W, BTN_H, live ? C.cyan : C.faint, 1);
    ui.text(glyph, x + BAR_W / 2, y + BTN_H / 2 + 1, { size: 11, align: "center", color: live ? C.text : C.dim });
  }
}
