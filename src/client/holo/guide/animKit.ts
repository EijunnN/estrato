/**
 * Drawing kit for the GUÍA page's animated schematics (Canvas 2D, local box coordinates): labelled machine blocks,
 * belts with items riding them, pipes with flowing fluid, cables (props: animProps.ts). Pure drawing, no state.
 */

export type P = readonly [number, number];
type G = CanvasRenderingContext2D;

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
  faint: "rgba(79,224,255,0.14)",
};
const FONT = '"Chakra Petch", "Segoe UI", ui-sans-serif, sans-serif';

/** Background: a faint blueprint grid. */
export function frame(g: G, w: number, h: number) {
  g.fillStyle = "rgba(3,16,26,0.94)";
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

/** A machine block (top-left x, y) with its name and a status lamp that blinks while it works. */
export function machine(
  g: G,
  x: number,
  y: number,
  w: number,
  h: number,
  name: string,
  color = COL.cyan,
  t = 0,
  on = true,
) {
  g.fillStyle = "rgba(79,224,255,0.08)";
  g.fillRect(x, y, w, h);
  g.strokeStyle = color;
  g.lineWidth = 2;
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  g.fillStyle = color;
  g.fillRect(x, y, w, 4);
  const lit = on && Math.sin(t * 6) > -0.4;
  g.fillStyle = lit ? COL.green : "rgba(255,255,255,0.15)";
  g.fillRect(x + w - 12, y + 9, 6, 6);
  label(g, name, x + w / 2, y + h / 2 + 2, COL.text, 12);
}

export function polyline(g: G, pts: readonly P[], color: string, width = 4, dash: number[] = [], offset = 0) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineJoin = "round";
  g.lineCap = "round";
  g.setLineDash(dash);
  g.lineDashOffset = offset;
  g.beginPath();
  for (const [i, [x, y]] of pts.entries()) {
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  g.setLineDash([]);
}

export function pathLength(pts: readonly P[]): number {
  let n = 0;
  for (let i = 1; i < pts.length; i++) n += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
  return n;
}

/** The point `d` along a polyline (clamped to its ends). */
export function along(pts: readonly P[], d: number): P {
  let left = Math.max(0, d);
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]!;
    const [bx, by] = pts[i]!;
    const seg = Math.hypot(bx - ax, by - ay);
    if (left <= seg && seg > 0) return [ax + ((bx - ax) * left) / seg, ay + ((by - ay) * left) / seg];
    left -= seg;
  }
  return pts[pts.length - 1]!;
}

/** A belt along `pts` with items riding it at `speed` px/s, `gap` apart (colors cycle through `colors`). */
export function belt(
  g: G,
  pts: readonly P[],
  t: number,
  colors: readonly string[] = [COL.amber],
  speed = 60,
  gap = 34,
) {
  polyline(g, pts, "rgba(20,40,52,0.95)", 14);
  polyline(g, pts, "rgba(79,224,255,0.35)", 2, [6, 10], -t * speed);
  const len = pathLength(pts);
  const shift = (t * speed) % gap;
  for (let d = shift, i = 0; d < len; d += gap, i++) {
    const [x, y] = along(pts, d);
    const k = Math.floor((t * speed) / gap);
    g.fillStyle = colors[(((k - i) % colors.length) + colors.length) % colors.length]!;
    g.fillRect(x - 5, y - 5, 10, 10);
  }
}

/** A pipe along `pts` with fluid flowing (dashes) in `color`. */
export function pipe(g: G, pts: readonly P[], t: number, color: string, flowing = true) {
  polyline(g, pts, "rgba(30,50,60,0.95)", 10);
  polyline(g, pts, color, 4, flowing ? [10, 8] : [], flowing ? -t * 70 : 0);
}

/** A power cable sagging from a to b with energy pulses running along it. */
export function cable(g: G, a: P, b: P, t: number, sag = 26, color = COL.amber) {
  const mid: P = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + sag];
  const pts: P[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const x = (1 - u) ** 2 * a[0] + 2 * (1 - u) * u * mid[0] + u * u * b[0];
    const y = (1 - u) ** 2 * a[1] + 2 * (1 - u) * u * mid[1] + u * u * b[1];
    pts.push([x, y]);
  }
  polyline(g, pts, "rgba(255,181,71,0.45)", 2);
  const len = pathLength(pts);
  for (let k = 0; k < 3; k++) {
    const [x, y] = along(pts, ((t * 120 + (k * len) / 3) % len) + 0);
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, 3.5, 0, Math.PI * 2);
    g.fill();
  }
  return pts;
}

/** Points from flat x, y pairs: pts(0, 0, 10, 0) is [[0, 0], [10, 0]]. */
export function pts(...xy: number[]): P[] {
  const out: P[] = [];
  for (let i = 0; i + 1 < xy.length; i += 2) out.push([xy[i]!, xy[i + 1]!]);
  return out;
}

export const ease = (u: number) => u * u * (3 - 2 * u);
export const clamp01 = (u: number) => Math.max(0, Math.min(1, u));
