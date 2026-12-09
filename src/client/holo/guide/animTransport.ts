import {
  along,
  belt,
  COL,
  cable,
  clamp01,
  ease,
  label,
  machine,
  type P,
  pathLength,
  pipe,
  polyline,
  pts,
} from "./animKit";
import { figure, key, water } from "./animProps";

type G = CanvasRenderingContext2D;

/** A lattice tower whose cable arm is at (x, top). */
function tower(g: G, x: number, top: number, foot: number) {
  polyline(g, pts(x - 18, foot, x, top, x + 18, foot), COL.dim, 3);
  polyline(g, pts(x - 22, top + 8, x + 22, top + 8), COL.dim, 3);
}

/** High-voltage towers 120 m apart; the player hangs on the zipline (F), hops to the next span at each tower. */
export function zipline(g: G, t: number, w: number, h: number) {
  const foot = h - 30;
  const xs = [60, 300, 540, w - 40];
  for (const x of xs) tower(g, x, 70, foot);
  const spans = xs.slice(1).map((x, i) => cable(g, [xs[i]!, 78], [x, 78], t, 50));
  label(g, "120 m POR TRAMO", 180, 40, COL.amber, 12);
  const all = spans.flat();
  const len = pathLength(all);
  const d = ((t * 0.12) % 1) * len;
  const [px, py] = along(all, d);
  polyline(g, pts(px, py, px, py + 18), COL.text, 2);
  figure(g, px, py + 44, COL.text);
  key(g, "F", 70, h - 70, (t % 4) / 4 < 0.2 ? 1 : 0.25);
  label(g, "ENGANCHARSE", 100, h - 69, COL.amber, 12, "left");
  label(g, "SALTO AUTOMÁTICO EN CADA TORRE · ESPACIO SUELTA", w / 2 + 60, h - 10, COL.dim, 11);
}

/** A sending port and a receiving port on one channel; the drone flies the cargo over and back. */
export function drones(g: G, t: number, w: number, h: number) {
  const a: P = [120, h - 70];
  const b: P = [w - 140, h - 70];
  machine(g, a[0] - 60, a[1] - 20, 120, 60, "ENVÍO · CANAL 3", COL.cyan, t);
  machine(g, b[0] - 60, b[1] - 20, 120, 60, "RECEPCIÓN · CANAL 3", COL.amber, t);
  const leg = (t * 0.22) % 2;
  const out = leg < 1;
  const u = ease(out ? leg : leg - 1);
  const [fx, tx] = out ? [a[0], b[0]] : [b[0], a[0]];
  const x = fx + (tx - fx) * u;
  const y = a[1] - 40 - Math.sin(u * Math.PI) * 170;
  polyline(
    g,
    [
      [a[0], a[1] - 40],
      [(a[0] + b[0]) / 2, a[1] - 210],
      [b[0], b[1] - 40],
    ],
    "rgba(79,224,255,0.25)",
    2,
    [6, 8],
    -t * 30,
  );
  g.fillStyle = COL.text;
  g.fillRect(x - 22, y - 4, 44, 8);
  for (const s of [-1, 1]) {
    g.fillStyle = "rgba(220,240,255,0.5)";
    g.fillRect(x + s * 22 - 12, y - 9 + Math.sin(t * 50) * 1.5, 24, 3);
  }
  if (out) {
    g.fillStyle = COL.amber;
    g.fillRect(x - 9, y + 4, 18, 14);
  }
  label(g, out ? "CARGA EN VUELO" : "REGRESO Y RECARGA", w / 2, 30, out ? COL.amber : COL.cyan, 13);
}

/** Two stations, a bridge over water on piers, the train shuttling: load, travel, unload. */
export function trains(g: G, t: number, w: number, h: number) {
  const rail = h - 110;
  water(g, 250, rail + 20, 320, h - rail - 20, t);
  for (let x = 280; x < 560; x += 70) {
    g.fillStyle = "rgba(170,222,236,0.35)";
    g.fillRect(x, rail + 4, 10, h - rail);
  }
  polyline(g, pts(40, rail, w - 40, rail), COL.dim, 4);
  polyline(g, pts(40, rail + 8, w - 40, rail + 8), COL.dim, 2, [4, 10]);
  label(g, "PUENTE SOBRE PILARES", 410, h - 18, COL.water, 11);
  machine(g, 40, rail - 90, 120, 70, "CARGA", COL.cyan, t);
  machine(g, w - 160, rail - 90, 120, 70, "DESCARGA", COL.amber, t);
  const cycle = (t * 0.1) % 1;
  const phase = cycle < 0.15 ? 0 : cycle < 0.5 ? 1 : cycle < 0.65 ? 2 : 3;
  const run =
    phase === 1 ? ease((cycle - 0.15) / 0.35) : phase === 3 ? 1 - ease((cycle - 0.65) / 0.35) : phase === 2 ? 1 : 0;
  const x = 170 + run * (w - 440);
  const full = phase === 1 || (phase === 0 && cycle > 0.08) || (phase === 2 && cycle < 0.58);
  g.fillStyle = COL.cyan;
  g.fillRect(x, rail - 34, 70, 30);
  for (let i = 0; i < 2; i++) {
    g.strokeStyle = COL.cyan;
    g.strokeRect(x + 76 + i * 64, rail - 30, 58, 26);
    if (full) {
      g.fillStyle = COL.amber;
      g.fillRect(x + 82 + i * 64, rail - 24, 46, 14);
    }
  }
  key(g, "E", x + 35, rail - 56, 0.3);
  const status = ["CARGANDO", "EN MARCHA", "DESCARGANDO", "REGRESO"][phase]!;
  label(g, `LÍNEA 1 · ${status}`, w / 2, 30, COL.cyan, 13);
}

/** Uranium into the reactor cooled by two pumps; three 90° belts into the manufacturer; parts to the nexus, launch. */
export function orbital(g: G, t: number, w: number, h: number) {
  water(g, 0, h - 50, 170, 50, t);
  machine(g, 20, h - 100, 60, 40, "BOMBA", COL.water, t);
  machine(g, 95, h - 100, 60, 40, "BOMBA", COL.water, t);
  machine(g, 40, 50, 120, 110, "REACTOR 3 MW", "#5cff6a", t);
  const glow = 0.4 + 0.3 * Math.sin(t * 3);
  g.fillStyle = `rgba(92,255,106,${glow})`;
  g.beginPath();
  g.arc(100, 120, 16, 0, Math.PI * 2);
  g.fill();
  pipe(g, pts(50, h - 100, 50, 160), t, COL.water);
  pipe(g, pts(125, h - 100, 125, 160), t, COL.water);
  cable(g, [160, 70], [300, 90], t, 20);
  const mx = 300;
  machine(g, mx, 90, 150, 150, "MANUFACTURADOR", COL.violet, t);
  // Three belts at 90° side by side into its three mouths (beams, titanium, polymer).
  const feeds: Array<[number, string]> = [
    [110, "#c9ccd6"],
    [165, "#9aa6ff"],
    [220, "#e9f2ff"],
  ];
  for (const [i, [y, color]] of feeds.entries())
    belt(g, pts(190 + i * 34, h - 10, 190 + i * 34, y, mx, y), t + i, [color], 50, 30);
  const nx = w - 170;
  belt(g, pts(mx + 150, 165, nx, 165), t, [COL.violet, "#5cff6a"], 50, 44);
  label(g, "PIEZAS ORBITALES", (mx + 150 + nx) / 2, 140, COL.violet, 11);
  machine(g, nx, 120, 90, 120, "NEXO", COL.cyan, t);
  const launch = (t * 0.2) % 1;
  const rise = ease(clamp01((launch - 0.3) / 0.7));
  if (launch > 0.15) {
    const grad = g.createLinearGradient(0, 0, 0, 120);
    grad.addColorStop(0, "rgba(79,224,255,0)");
    grad.addColorStop(1, "rgba(79,224,255,0.8)");
    g.fillStyle = grad;
    g.fillRect(nx + 38, 120 - 120 * Math.max(rise, 0.2), 14, 120 * Math.max(rise, 0.2));
    g.fillStyle = "#ffd27a";
    g.beginPath();
    g.arc(nx + 45, 112 - rise * 100, 6, 0, Math.PI * 2);
    g.fill();
  }
  label(g, "SELLAR Y LANZAR A ÓRBITA", nx + 45, h - 30, COL.amber, 12);
}
