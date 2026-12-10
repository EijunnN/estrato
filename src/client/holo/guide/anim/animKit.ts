import { ITEMS, type ItemId } from "../../../../shared/data/items";
import { along, type P, pathLength, polyline } from "./animPath";

/**
 * Drawing kit for the GUÍA page's animated schematics (Canvas 2D, local box coordinates): the opaque blueprint
 * backdrop, labels, the real 3D item renders (sprites), machine pedestals and belts carrying real items.
 * Pure drawing, no state. Paths, cables and pipes: animPath.ts; props: animProps.ts.
 */

export { along, cable, clamp01, ease, type P, pathLength, pipe, polyline, pts } from "./animPath";

type G = CanvasRenderingContext2D;
/** The menu's cached 3D renders of each item (null while loading, or in tests without WebGL). */
export type IconLookup = (id: ItemId) => HTMLCanvasElement | null;
export const NO_ICONS: IconLookup = () => null;

export const COL = {
  cyan: "#4fe0ff",
  amber: "#ffb547",
  green: "#5dffa8",
  gas: "#b6ff3a",
  water: "#3fb8ff",
  red: "#ff5a4a",
  violet: "#c9a6ff",
  text: "#dff6ff",
  dim: "rgba(170,222,236,0.6)",
  faint: "rgba(79,224,255,0.1)",
};
const FONT = '"Chakra Petch", "Segoe UI", ui-sans-serif, sans-serif';

/** Background: solid (alpha 1, so the panel hides the world behind it, as the map does) with a blueprint grid. */
export function frame(g: G, w: number, h: number) {
  g.fillStyle = "#04121d";
  g.fillRect(0, 0, w, h);
  g.fillStyle = COL.faint;
  for (let x = 0; x <= w; x += 40) g.fillRect(x, 0, 1, h);
  for (let y = 0; y <= h; y += 40) g.fillRect(0, y, w, 1);
}

export function label(
  g: G,
  text: string,
  x: number,
  y: number,
  color = COL.dim,
  size = 12,
  align: CanvasTextAlign = "center",
) {
  g.font = `700 ${size}px ${FONT}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = "middle";
  g.fillText(text, x, y);
}

/** The real 3D render of item `id` centered at (cx, cy) in a `size` square; a color square while there is none. */
export function sprite(g: G, icons: IconLookup, id: ItemId, cx: number, cy: number, size: number, fallback?: string) {
  const icon = icons(id);
  if (icon) {
    g.drawImage(icon, cx - size / 2, cy - size / 2, size, size);
    return;
  }
  const s = size * 0.45;
  g.fillStyle = fallback ?? ITEMS[id].color;
  g.fillRect(cx - s / 2, cy - s / 2, s, s);
}

export interface MachineLook {
  /** The machine's item: its real 3D model stands on the pedestal. */
  item?: ItemId;
  icons?: IconLookup;
  /** The status LED blinks while it works. */
  on?: boolean;
  /** Item mouths to mark on the sides: IN (amber, left), OUT (cyan, right). */
  io?: "in" | "out" | "both";
}

/** A machine pedestal (top-left x, y): technical frame, its real model, status LED, mouths and a name strip. */
export function machine(
  g: G,
  x: number,
  y: number,
  w: number,
  h: number,
  name: string,
  color = COL.cyan,
  t = 0,
  look: MachineLook = {},
) {
  g.fillStyle = "rgba(10,34,50,0.96)";
  g.fillRect(x, y, w, h);
  g.strokeStyle = color;
  g.globalAlpha = 0.5;
  g.lineWidth = 1;
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  g.globalAlpha = 1;
  g.lineWidth = 2;
  for (const [cx, cy, sx, sy] of [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x, y + h, 1, -1],
    [x + w, y + h, -1, -1],
  ] as const)
    polyline(
      g,
      [
        [cx + sx * 10, cy],
        [cx, cy],
        [cx, cy + sy * 10],
      ],
      color,
      2,
    );
  const strip = name ? 20 : 0;
  if (look.item) {
    const area = h - strip;
    const cx = x + w / 2;
    g.globalAlpha = 0.22;
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(cx, y + area - 9, w * 0.34, 5, 0, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    sprite(g, look.icons ?? NO_ICONS, look.item, cx, y + area / 2 + 1, Math.min(w * 1.05, area * 1.12));
  }
  const lit = (look.on ?? true) && Math.sin(t * 6) > -0.4;
  g.fillStyle = lit ? COL.green : "rgba(255,255,255,0.15)";
  g.beginPath();
  g.arc(x + w - 11, y + 11, 3.5, 0, Math.PI * 2);
  g.fill();
  if (look.io === "in" || look.io === "both") port(g, x, y + (h - strip) / 2, "IN");
  if (look.io === "out" || look.io === "both") port(g, x + w, y + (h - strip) / 2, "OUT");
  if (!name) return;
  if (!look.item) return label(g, name, x + w / 2, y + h / 2 + 2, COL.text, 12);
  g.fillStyle = "rgba(0,0,0,0.45)";
  g.fillRect(x + 1, y + h - strip, w - 2, strip - 1);
  g.fillStyle = color;
  g.fillRect(x + 1, y + h - strip, w - 2, 1);
  label(g, name, x + w / 2, y + h - strip / 2, COL.text, 11);
}

function port(g: G, x: number, y: number, kind: "IN" | "OUT") {
  const color = kind === "OUT" ? COL.cyan : COL.amber;
  g.fillStyle = color;
  g.fillRect(x - 4, y - 9, 8, 18);
  label(g, kind, x, y - 17, color, 9);
}

export interface BeltCargo {
  /** Real items riding it, in turn (their 3D renders). */
  items?: readonly ItemId[];
  icons?: IconLookup;
  /** Plain squares when there are no items. */
  colors?: readonly string[];
  speed?: number;
  gap?: number;
  /** Item sprite size (px); by default it fits the gap. */
  size?: number;
}

/** A belt along `pts` with items riding it at `speed` px/s, `gap` apart (cycling through `items` or `colors`). */
export function belt(g: G, pts: readonly P[], t: number, cargo: BeltCargo = {}) {
  const { speed = 60, gap = 34, items, icons = NO_ICONS, colors = [COL.amber] } = cargo;
  const size = cargo.size ?? Math.min(gap * 0.95, 30);
  polyline(g, pts, "rgba(20,40,52,0.95)", 16);
  polyline(g, pts, "rgba(79,224,255,0.35)", 2, [6, 10], -t * speed);
  const len = pathLength(pts);
  const shift = (t * speed) % gap;
  const k = Math.floor((t * speed) / gap);
  for (let d = shift, i = 0; d < len; d += gap, i++) {
    const [x, y] = along(pts, d);
    const n = items?.length ?? colors.length;
    const pick = (((k - i) % n) + n) % n;
    const id = items?.[pick];
    if (id) sprite(g, icons, id, x, y - 3, size);
    else {
      g.fillStyle = colors[pick]!;
      g.fillRect(x - 5, y - 5, 10, 10);
    }
  }
}
