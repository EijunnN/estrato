/** Path helpers for the GUÍA schematics: polylines, distances along them, power cables and pipes. */

export type P = readonly [number, number];
type G = CanvasRenderingContext2D;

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

/** Points from flat x, y pairs: pts(0, 0, 10, 0) is [[0, 0], [10, 0]]. */
export function pts(...xy: number[]): P[] {
  const out: P[] = [];
  for (let i = 0; i + 1 < xy.length; i += 2) out.push([xy[i]!, xy[i + 1]!]);
  return out;
}

/** A pipe along `pts` with fluid flowing (dashes) in `color`. */
export function pipe(g: G, pts: readonly P[], t: number, color: string, flowing = true) {
  polyline(g, pts, "rgba(30,50,60,0.95)", 10);
  polyline(g, pts, color, 4, flowing ? [10, 8] : [], flowing ? -t * 70 : 0);
}

/** A power cable sagging from a to b with energy pulses running along it. */
export function cable(g: G, a: P, b: P, t: number, sag = 26, color = "#ffb547") {
  const mid: P = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + sag];
  const line: P[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const x = (1 - u) ** 2 * a[0] + 2 * (1 - u) * u * mid[0] + u * u * b[0];
    const y = (1 - u) ** 2 * a[1] + 2 * (1 - u) * u * mid[1] + u * u * b[1];
    line.push([x, y]);
  }
  polyline(g, line, "rgba(255,181,71,0.45)", 2);
  const len = pathLength(line);
  for (let k = 0; k < 3; k++) {
    const [x, y] = along(line, (t * 120 + (k * len) / 3) % len);
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, 3.5, 0, Math.PI * 2);
    g.fill();
  }
  return line;
}

export const ease = (u: number) => u * u * (3 - 2 * u);
export const clamp01 = (u: number) => Math.max(0, Math.min(1, u));
