import { getLocale } from "../../../shared/i18n/locale";
import { t } from "../../../shared/i18n/t";
import { bearing, type CompassMark, distanceLabel, heading } from "./compassMarks";

const H = 64;
/** The two rows marker labels go in, under the cardinal points. */
const ROWS = [47, 58];
/** Degrees from the center to either end of the bar. */
const HALF_FOV = 95;
/** Cardinal points, clockwise from north (only SW, W and NW are written differently per language). */
const points = () => ["N", "NE", "E", "SE", "S", t("hud.pointSW"), t("hud.pointW"), t("hud.pointNW")];

/**
 * The holographic compass across the top of the screen: the cardinal points aligned with the tactical map's north
 * (yaw 0), ticks every 15°, the heading in the middle, and markers for whatever `compassMarks` lists as they come
 * into its field, each with its distance. Drawn on a canvas, only when something on it changes.
 */
export class CompassHud {
  private readonly canvas = document.createElement("canvas");
  private readonly g: CanvasRenderingContext2D | null;
  private last = "";

  constructor(parent: HTMLElement) {
    this.canvas.id = "compass";
    this.canvas.style.height = `${H}px`;
    parent.append(this.canvas);
    this.g = this.canvas.getContext("2d");
    new ResizeObserver(([entry]) => {
      if (!entry?.contentRect.width) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      this.canvas.width = Math.round(entry.contentRect.width * dpr);
      this.canvas.height = H * dpr;
      this.g?.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.last = "";
    }).observe(this.canvas);
  }

  update(at: { x: number; z: number }, yaw: number, marks: CompassMark[]) {
    const head = heading(yaw);
    const shown = marks
      .map((m) => ({ m, rel: wrap(bearing(at, m.x, m.z) - head), d: Math.hypot(m.x - at.x, m.z - at.z) }))
      .filter((s) => Math.abs(s.rel) <= HALF_FOV && s.d > 2);
    const key = `${getLocale()}|${head.toFixed(1)}|${shown.map((s) => `${s.m.tag}${s.rel.toFixed(1)}${distanceLabel(s.d)}`).join()}`;
    if (key === this.last || !this.g) return;
    this.last = key;
    this.draw(this.g, head, shown);
  }

  private draw(g: CanvasRenderingContext2D, head: number, shown: Array<{ m: CompassMark; rel: number; d: number }>) {
    const W = this.canvas.width / g.getTransform().a;
    const x = (rel: number) => W / 2 + (rel / HALF_FOV) * (W / 2 - 10);
    g.clearRect(0, 0, W, H);
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (let a = 0; a < 360; a += 15) {
      const rel = wrap(a - head);
      if (Math.abs(rel) > HALF_FOV) continue;
      const major = a % 45 === 0;
      const fade = 1 - (Math.abs(rel) / HALF_FOV) ** 2;
      g.globalAlpha = 0.25 + 0.75 * fade;
      g.fillStyle = a === 0 ? "#ff6a50" : "#bff4ff";
      g.fillRect(x(rel) - 0.5, major ? 14 : 18, 1, major ? 10 : 5);
      if (!major) continue;
      g.font = `${a % 90 === 0 ? 700 : 600} ${a % 90 === 0 ? 14 : 11}px ui-monospace, monospace`;
      g.fillText(points()[a / 45] ?? "", x(rel), 34);
    }
    g.globalAlpha = 1;
    for (const { m, rel } of [...shown].sort((p, q) => q.d - p.d)) this.pip(g, m, x(rel));
    // Labels, nearest first: each takes the first row where it overlaps nothing (the heading keeps the middle of the
    // first one); one that fits nowhere keeps only its pip.
    g.font = "700 10px ui-monospace, monospace";
    const taken: Array<Array<[number, number]>> = [[[W / 2 - 20, W / 2 + 20]], []];
    for (const { m, rel, d } of [...shown].sort((p, q) => p.d - q.d)) {
      const text = m.tag ? `${m.tag} ${distanceLabel(d)}` : distanceLabel(d);
      const half = g.measureText(text).width / 2 + 4;
      const at = x(rel);
      if (at < half || at + half > W) continue;
      const row = taken.findIndex((spans) => spans.every(([a, b]) => at + half < a || at - half > b));
      if (row < 0) continue;
      taken[row]?.push([at - half, at + half]);
      g.fillStyle = m.color;
      g.strokeStyle = "rgba(2,10,16,0.85)";
      g.lineWidth = 3;
      g.strokeText(text, at, ROWS[row] ?? 0);
      g.fillText(text, at, ROWS[row] ?? 0);
    }
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.moveTo(W / 2 - 5, 0);
    g.lineTo(W / 2 + 5, 0);
    g.lineTo(W / 2, 7);
    g.fill();
    g.font = "600 10px ui-monospace, monospace";
    g.fillStyle = "#9fdcf0";
    g.fillText(`${Math.round(head)}°`, W / 2, 47);
  }

  /** One marker's colored pip on the scale. */
  private pip(g: CanvasRenderingContext2D, m: CompassMark, x: number) {
    g.fillStyle = m.color;
    g.strokeStyle = "rgba(2,10,16,0.85)";
    g.lineWidth = 2;
    g.beginPath();
    if (m.kind === "ping") g.arc(x, 8, 5, 0, Math.PI * 2);
    else if (m.kind === "deposit") g.rect(x - 3.5, 4.5, 7, 7);
    else {
      g.moveTo(x, 2);
      g.lineTo(x + 5, 8);
      g.lineTo(x, 14);
      g.lineTo(x - 5, 8);
      g.closePath();
    }
    g.stroke();
    g.fill();
  }
}

/** An angle difference folded into -180..180. */
const wrap = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;
