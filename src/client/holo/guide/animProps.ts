import { COL, label, type P, polyline } from "./animKit";

/** Props for the GUÍA schematics: mouths, key badges, smoke, water, bolts and the player's figure. */
type G = CanvasRenderingContext2D;

/** An item mouth: OUT (cyan, pointing out) or IN (amber). */
export function mouth(g: G, x: number, y: number, kind: "in" | "out") {
  g.fillStyle = kind === "out" ? COL.cyan : COL.amber;
  g.fillRect(x - 5, y - 9, 10, 18);
  label(g, kind === "out" ? "OUT" : "IN", x, y - 18, kind === "out" ? COL.cyan : COL.amber, 10);
}

/** A key badge, as on the keyboard. */
export function key(g: G, k: string, x: number, y: number, pulse = 0) {
  g.fillStyle = `rgba(255,181,71,${0.2 + 0.5 * pulse})`;
  g.fillRect(x - 14, y - 13, 28, 26);
  g.strokeStyle = COL.amber;
  g.lineWidth = 2;
  g.strokeRect(x - 14, y - 13, 28, 26);
  label(g, k, x, y + 1, COL.text, 14);
}

/** Smoke or steam rising from (x, y). */
export function puff(g: G, x: number, y: number, t: number, color = "rgba(220,240,255,0.35)", n = 4) {
  for (let i = 0; i < n; i++) {
    const u = (t * 0.6 + i / n) % 1;
    g.fillStyle = color;
    g.globalAlpha = 1 - u;
    g.beginPath();
    g.arc(x + Math.sin(u * 6 + i) * 6, y - u * 50, 5 + u * 10, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
}

/** Water with moving swell in the rectangle (x, y, w, h). */
export function water(g: G, x: number, y: number, w: number, h: number, t: number) {
  g.fillStyle = "rgba(40,140,220,0.28)";
  g.fillRect(x, y, w, h);
  const swell: P[] = [];
  for (let px = x; px <= x + w; px += 8) swell.push([px, y + Math.sin(px * 0.05 + t * 2.4) * 3]);
  polyline(g, swell, "rgba(120,210,255,0.8)", 2);
}

/** A lightning bolt (power), centered at (x, y). */
export function bolt(g: G, x: number, y: number, color = COL.amber, s = 1) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x + 3 * s, y - 12 * s);
  g.lineTo(x - 6 * s, y + 2 * s);
  g.lineTo(x, y + 2 * s);
  g.lineTo(x - 3 * s, y + 12 * s);
  g.lineTo(x + 7 * s, y - 3 * s);
  g.lineTo(x + 1 * s, y - 3 * s);
  g.closePath();
  g.fill();
}

/** A suited figure (head and body), for the player. */
export function figure(g: G, x: number, y: number, color = COL.text, mask = false) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y - 22, 7, 0, Math.PI * 2);
  g.fill();
  g.fillRect(x - 6, y - 14, 12, 18);
  g.fillRect(x - 6, y + 4, 4, 10);
  g.fillRect(x + 2, y + 4, 4, 10);
  if (mask) {
    g.fillStyle = COL.green;
    g.fillRect(x - 6, y - 22, 12, 5);
  }
}
