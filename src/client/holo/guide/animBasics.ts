import { belt, COL, cable, clamp01, ease, label, machine, type P, polyline, pts } from "./animKit";
import { bolt, figure, key, mouth, puff } from "./animProps";

type G = CanvasRenderingContext2D;

/** Extractor on a ferrite deposit, cabled to a generator burning branches; ore fills the hopper. */
export function power(g: G, t: number, w: number, h: number) {
  const ground = h - 60;
  g.fillStyle = "rgba(90,70,50,0.35)";
  g.fillRect(0, ground, w, 60);
  g.fillStyle = "rgba(255,138,58,0.55)";
  g.beginPath();
  g.ellipse(180, ground + 8, 90, 16, 0, 0, Math.PI * 2);
  g.fill();
  label(g, "YACIMIENTO DE FERRITA", 180, ground + 36, "#ff8a3a");
  machine(g, 120, ground - 150, 120, 150, "EXTRACTOR", COL.cyan, t);
  const drill = Math.sin(t * 20) * 4;
  g.fillStyle = COL.cyan;
  g.fillRect(176, ground - 6 + drill, 8, 22);
  const fill = (t * 0.15) % 1;
  g.fillStyle = "rgba(255,138,58,0.8)";
  g.fillRect(132, ground - 40 - 50 * fill, 14, 50 * fill);
  label(g, `${Math.floor(fill * 60)}/60`, 139, ground - 104, "#ff8a3a", 10);
  machine(g, 560, ground - 130, 150, 130, "GENERADOR", COL.amber, t);
  puff(g, 690, ground - 140, t, "rgba(60,70,80,0.55)");
  const fuel: P[] = pts(460, ground - 40, 560, ground - 40);
  polyline(g, fuel, "rgba(255,181,71,0.35)", 2, [4, 6], -t * 40);
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.5 + i / 3) % 1;
    g.fillStyle = "#b57a3a";
    g.fillRect(460 + u * 90, ground - 46, 12, 6);
  }
  label(g, "RAMAS · TRONCOS · CARBÓN", 500, ground - 22, COL.amber, 10);
  cable(g, [240, ground - 130], [560, ground - 110], t, 40);
  label(g, "CABLE · HASTA 30 m POR TRAMO", 400, ground - 178, COL.amber, 11);
  bolt(g, 635, ground - 170, COL.amber, 1.3);
  const load = 0.55 + 0.25 * Math.sin(t * 0.8);
  g.fillStyle = "rgba(255,255,255,0.12)";
  g.fillRect(590, 34, 180, 10);
  g.fillStyle = COL.green;
  g.fillRect(590, 34, 180 * load, 10);
  label(g, `RED · ${Math.round(load * 240)} / 240 kW`, 680, 22, COL.green, 11);
}

/** A belt from a storage OUT into a smelter IN, switching between a curve and a 90° run; E plucks an item off it. */
export function belts(g: G, t: number, w: number) {
  const straight = Math.floor(t / 4) % 2 === 0;
  machine(g, 40, 60, 130, 100, "ALMACÉN", COL.cyan, t);
  mouth(g, 176, 110, "out");
  machine(g, w - 190, 190, 140, 110, "FUNDIDORA", COL.amber, t);
  mouth(g, w - 196, 245, "in");
  const a: P = [182, 110];
  const b: P = [w - 202, 245];
  const pts: P[] = straight
    ? [a, [420, 110], [420, 245], b]
    : Array.from({ length: 24 }, (_, i): P => {
        const u = i / 23;
        const k = ease(u);
        return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * k];
      });
  belt(g, pts, t, [COL.amber, "#ff8a3a"]);
  key(g, "T", 70, 260, straight ? 1 : 0.3);
  label(g, straight ? "TRAZADO 90°" : "TRAZADO CURVO", 150, 261, COL.amber, 13, "left");
  // E: one item lifted from the belt toward the suit.
  const cyc = (t % 3) / 3;
  const [ix, iy] = straight ? [420, 180] : [430, 170];
  key(g, "E", ix + 70, iy - 40, cyc < 0.3 ? 1 : 0.2);
  if (cyc > 0.15) {
    const u = clamp01((cyc - 0.15) / 0.4);
    g.globalAlpha = 1 - u;
    g.fillStyle = COL.green;
    g.fillRect(ix - 6 + u * 60, iy - 6 - u * 70, 12, 12);
    label(g, "+1", ix + 14 + u * 60, iy - 18 - u * 70, COL.green, 13);
    g.globalAlpha = 1;
  }
  label(g, "OUT (cian) → IN (ámbar) · 1,5 m/s", w / 2, 30, COL.dim, 12);
}

/** A splitter dealing one line to three in turns, and a smart splitter sending iron one way and the overflow aside. */
export function routers(g: G, t: number, w: number, h: number) {
  machine(g, 150, 120, 90, 90, "DIVISOR", COL.cyan, t);
  belt(g, pts(20, 165, 150, 165), t, [COL.amber]);
  const turn = Math.floor(t * 1.5) % 3;
  const outs: P[][] = [
    pts(240, 140, 330, 140, 330, 60, 400, 60),
    pts(240, 165, 400, 165),
    pts(240, 190, 330, 190, 330, 270, 400, 270),
  ];
  outs.forEach((o, i) => {
    belt(g, o, t + i * 0.3, [COL.amber], 50, 40);
    label(g, `SALIDA ${i + 1}`, 440, o[o.length - 1]![1], i === turn ? COL.green : COL.dim, 11);
  });
  label(g, "POR TURNOS 1 → 2 → 3", 195, 100, COL.cyan, 11);
  const x0 = w - 330;
  machine(g, x0 + 90, 130, 110, 90, "INTELIGENTE", COL.violet, t);
  belt(g, pts(x0 - 20, 175, x0 + 90, 175), t, [COL.amber, COL.cyan, COL.amber, "#ff8a3a"]);
  belt(g, pts(x0 + 200, 150, x0 + 300, 150, x0 + 300, 60), t, [COL.amber], 60, 34);
  label(g, "LINGOTE FERRITA", x0 + 290, 40, COL.amber, 11, "right");
  belt(g, pts(x0 + 200, 200, x0 + 300, 200, x0 + 300, h - 40), t, [COL.cyan, "#ff8a3a"], 40, 44);
  label(g, "EXCEDENTE", x0 + 300, h - 20, COL.violet, 11);
  label(g, "REGLA POR SALIDA", x0 + 145, 110, COL.violet, 11);
}

/** Side view: slabs on footings over a slope, a ramp, a wall and a lift carrying items up a floor. */
export function floors(g: G, t: number, w: number, h: number) {
  const slope = (x: number) => h - 40 - x * 0.12;
  g.fillStyle = "rgba(90,70,50,0.35)";
  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += 20) g.lineTo(x, slope(x));
  g.lineTo(w, h);
  g.fill();
  const top = h - 120;
  for (let i = 0; i < 4; i++) {
    const x = 40 + i * 100;
    g.fillStyle = "rgba(79,224,255,0.18)";
    g.fillRect(x, top, 100, 14);
    g.strokeStyle = COL.cyan;
    g.strokeRect(x, top, 100, 14);
    g.fillStyle = "rgba(79,224,255,0.1)";
    g.fillRect(x + 40, top + 14, 20, slope(x + 50) - top - 14);
  }
  label(g, "CIMIENTOS 8×8 · ZAPATAS", 240, top + 40, COL.cyan, 11);
  polyline(g, pts(440, top, 560, top - 60), COL.cyan, 10);
  label(g, "RAMPA +2 m", 500, top - 50, COL.cyan, 11);
  const up = top - 120;
  g.fillStyle = "rgba(201,166,255,0.18)";
  g.fillRect(560, up + 14, 16, top - up - 14);
  g.fillRect(560, up, 200, 14);
  g.strokeStyle = COL.violet;
  g.strokeRect(560, up, 200, 14);
  label(g, "MURO 4 m + PISO", 660, up - 14, COL.violet, 11);
  machine(g, 300, up - 30, 40, top - up + 30, "", COL.amber, t);
  label(g, "ELEVADOR", 320, up - 44, COL.amber, 11);
  belt(g, pts(60, top - 12, 300, top - 12), t, [COL.amber], 50, 40);
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.4 + i / 3) % 1;
    g.fillStyle = COL.amber;
    g.fillRect(314, top - 18 - u * (top - up - 10), 12, 10);
  }
  belt(g, pts(340, up - 12, 560, up - 12, 740, up - 12), t, [COL.amber], 50, 40);
  const walk = ease((t * 0.25) % 1);
  figure(g, 440 + walk * 120, top - 16 - walk * 60, COL.text);
}
