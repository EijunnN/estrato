/**
 * Tiny immediate-mode UI over a 2D canvas (the hologram's texture): pages draw
 * themselves every refresh and register clickable regions; the menu resolves
 * hover and clicks against those regions at the cursor.
 */

import { ITEMS, type ItemId } from "../../shared/data/items";

export const W = 1280;
export const H = 720;
export const C = {
  cyan: "#4fe0ff",
  text: "#dcf8ff",
  dim: "rgba(150,225,255,0.55)",
  faint: "rgba(79,224,255,0.16)",
  ok: "#6dffb0",
  bad: "#ff6a50",
  amber: "#ffc04a",
};
const FONT = '"Chakra Petch", "Segoe UI", ui-sans-serif, sans-serif';

interface Region {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TextStyle {
  size?: number;
  color?: string;
  bold?: boolean;
  align?: CanvasTextAlign;
  /** Widest the text may be: past it the font shrinks (down to MIN_FONT px), then the text is squeezed to fit. */
  maxW?: number;
}

/** Smallest font a fitted text shrinks to. */
export const MIN_FONT = 11;

/** The font size at which a text `width` px wide at `size` fits `maxW` (never below MIN_FONT, nor above `size`). */
export function fitSize(size: number, width: number, maxW: number): number {
  if (width <= maxW || width <= 0) return size;
  return Math.max(Math.min(size, MIN_FONT), Math.floor((size * maxW) / width));
}

export class HoloUI {
  readonly canvas = document.createElement("canvas");
  readonly ctx: CanvasRenderingContext2D;
  /** Region id under the cursor (from the previous draw). */
  hover: string | null = null;
  /** Rendered item icons (null while loading → a color swatch stands in). */
  icons: (id: ItemId) => HTMLCanvasElement | null = () => null;
  private regions: Region[] = [];

  constructor() {
    this.canvas.width = W;
    this.canvas.height = H;
    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas unavailable");
    this.ctx = ctx;
  }

  begin() {
    this.regions = [];
    this.ctx.clearRect(0, 0, W, H);
  }

  /** Register a clickable area; returns whether the cursor is over it. */
  region(id: string, x: number, y: number, w: number, h: number): boolean {
    this.regions.push({ id, x, y, w, h });
    return this.hover === id;
  }

  regionById(id: string) {
    return this.regions.find((x) => x.id === id);
  }
  /** Topmost region at canvas pixel (px, py). */
  hit(px: number, py: number): string | null {
    for (let i = this.regions.length - 1; i >= 0; i--) {
      const r = this.regions[i]!;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return r.id;
    }
    return null;
  }

  text(s: string, x: number, y: number, st: TextStyle = {}) {
    const c = this.ctx;
    const font = (px: number) => `${st.bold ? 700 : 500} ${px}px ${FONT}`;
    const size = st.size ?? 18;
    c.font = font(size);
    if (st.maxW !== undefined && typeof c.measureText === "function") {
      const fit = fitSize(size, c.measureText(s).width, st.maxW);
      if (fit !== size) c.font = font(fit);
    }
    c.fillStyle = st.color ?? C.text;
    c.textAlign = st.align ?? "left";
    c.textBaseline = "middle";
    if (st.maxW !== undefined) c.fillText(s, x, y, Math.max(1, st.maxW));
    else c.fillText(s, x, y);
  }

  /** Word-wrapped text; returns the y after the last line. */
  wrap(s: string, x: number, y: number, maxW: number, lineH: number, st: TextStyle = {}): number {
    const c = this.ctx;
    c.font = `${st.bold ? 700 : 500} ${st.size ?? 18}px ${FONT}`;
    let line = "";
    for (const word of s.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (c.measureText(next).width > maxW && line) {
        this.text(line, x, y, st);
        y += lineH;
        line = word;
      } else line = next;
    }
    if (line) this.text(line, x, y, st);
    return y + lineH;
  }

  fill(x: number, y: number, w: number, h: number, color: string) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
  }

  stroke(x: number, y: number, w: number, h: number, color: string, width = 1.5) {
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  /** Corner brackets (the hologram's framing motif). */
  brackets(x: number, y: number, w: number, h: number, color = C.cyan, len = 14, width = 2) {
    const c = this.ctx;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    for (const [cx, cy, dx, dy] of [
      [x, y, 1, 1],
      [x + w, y, -1, 1],
      [x, y + h, 1, -1],
      [x + w, y + h, -1, -1],
    ] as const) {
      c.moveTo(cx + dx * len, cy);
      c.lineTo(cx, cy);
      c.lineTo(cx, cy + dy * len);
    }
    c.stroke();
  }

  /** Clickable button; returns true while hovered. */
  button(
    id: string,
    label: string,
    x: number,
    y: number,
    w: number,
    h: number,
    enabled = true,
    accent = C.cyan,
    size = 20,
  ): boolean {
    const hot = this.region(id, x, y, w, h) && enabled;
    this.fill(x, y, w, h, hot ? accent : enabled ? "rgba(79,224,255,0.12)" : "rgba(120,140,150,0.08)");
    this.stroke(x, y, w, h, enabled ? accent : "rgba(150,170,180,0.35)");
    this.text(label, x + w / 2, y + h / 2 + 1, {
      size,
      bold: true,
      align: "center",
      color: hot ? "#02131a" : enabled ? C.text : C.dim,
      maxW: Math.max(w - 16, w * 0.75), // a label never spills out of its button (tiny glyph buttons keep their glyph)
    });
    return hot;
  }

  bar(x: number, y: number, w: number, h: number, frac: number, color = C.cyan) {
    this.fill(x, y, w, h, "rgba(79,224,255,0.12)");
    this.fill(x, y, w * Math.max(0, Math.min(1, frac)), h, color);
  }

  /** An item's icon in a `size` square; `dim` for items you don't have. */
  itemIcon(id: ItemId, x: number, y: number, size: number, dim = false) {
    this.regions.unshift({ id: `codex:${id}`, x, y, w: size, h: size });
    const icon = this.icons(id);
    if (!icon) return this.swatch(x, y, size, dim ? "rgba(120,140,150,0.3)" : ITEMS[id].color);
    const c = this.ctx;
    c.globalAlpha = dim ? 0.35 : 1;
    const pad = size * 0.18;
    c.drawImage(icon, x - pad, y - pad, size + pad * 2, size + pad * 2);
    c.globalAlpha = 1;
  }

  /** Small square swatch with a color. */
  swatch(x: number, y: number, size: number, color: string) {
    this.fill(x, y, size, size, color);
    this.stroke(x - 2, y - 2, size + 3, size + 3, "rgba(220,248,255,0.4)", 1);
  }
}
