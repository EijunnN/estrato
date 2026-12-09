import { belt, COL, cable, ease, label, machine, type P, pipe, polyline, pts } from "./animKit";
import { bolt, figure, key, puff, water } from "./animProps";

type G = CanvasRenderingContext2D;

/** A tank with its level (0..1) and fluid colour. */
function tank(g: G, x: number, y: number, w: number, h: number, level: number, color: string, name: string, t: number) {
  machine(g, x, y, w, h, "", COL.cyan, t);
  g.fillStyle = color;
  g.globalAlpha = 0.55;
  g.fillRect(x + 6, y + h - 6 - (h - 16) * level, w - 12, (h - 16) * level);
  g.globalAlpha = 1;
  label(g, name, x + w / 2, y - 12, COL.text, 11);
  label(g, `${Math.round(level * 100)} %`, x + w / 2, y + h / 2, COL.text, 13);
}

/** Pump on the water → cyan pipe → tank → turbine (rotor spinning, steam column, 720 kW out). */
export function steam(g: G, t: number, w: number, h: number) {
  water(g, 0, h - 70, 220, 70, t);
  machine(g, 50, h - 120, 110, 56, "BOMBA", COL.water, t);
  const tankX = 330;
  const level = 0.45 + 0.25 * Math.sin(t * 0.6);
  tank(g, tankX, 110, 100, 150, level, COL.water, "TANQUE", t);
  machine(g, w - 250, 90, 170, 170, "TURBINA", COL.amber, t);
  const rot = t * 8;
  g.strokeStyle = COL.amber;
  g.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = rot + (i * Math.PI) / 2;
    g.beginPath();
    g.moveTo(w - 165, 215);
    g.lineTo(w - 165 + Math.cos(a) * 26, 215 + Math.sin(a) * 26);
    g.stroke();
  }
  puff(g, w - 110, 80, t, "rgba(235,245,255,0.5)", 5);
  pipe(g, pts(160, h - 92, 250, h - 92, 250, 230, tankX, 230), t, COL.water);
  pipe(g, pts(tankX + 100, 200, w - 250, 200), t, COL.water);
  label(g, "TUBERÍA CIAN", 250, h - 60, COL.water, 11);
  const out: P[] = pts(w - 80, 175, w - 20, 175);
  polyline(g, out, COL.amber, 3);
  bolt(g, w - 40, 140, COL.amber, 1.4);
  label(g, "720 kW · 3× GENERADOR", w - 165, 290, COL.amber, 12);
  label(g, "1 BOMBA → 2 TURBINAS (2×)", w / 2, 30, COL.water, 13);
}

/** A toxic pocket: the masked player, a gas collector → green pipe → refinery → polymer on a belt. */
export function gas(g: G, t: number, w: number, h: number) {
  for (let i = 0; i < 7; i++) {
    const x = 60 + i * 50 + Math.sin(t * 0.7 + i) * 12;
    g.fillStyle = "rgba(182,255,58,0.1)";
    g.beginPath();
    g.ellipse(x, h - 110 + Math.cos(t + i) * 8, 90, 50, 0, 0, Math.PI * 2);
    g.fill();
  }
  label(g, "BOLSA DE GAS TÓXICO", 200, 40, COL.gas, 13);
  figure(g, 90, h - 60, COL.text, true);
  label(g, "RESPIRADOR R-7", 90, h - 18, COL.green, 11);
  machine(g, 170, h - 160, 120, 100, "COLECTOR", COL.gas, t);
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.8 + i / 4) % 1;
    g.fillStyle = `rgba(182,255,58,${1 - u})`;
    g.beginPath();
    g.arc(230 + Math.sin(i * 2 + t) * 20, h - 160 - u * 50, 4, 0, Math.PI * 2);
    g.fill();
  }
  pipe(g, pts(290, h - 110, 480, h - 110), t, COL.gas);
  label(g, "TUBERÍA VERDE · GAS", 385, h - 86, COL.gas, 11);
  machine(g, 480, h - 190, 150, 140, "REFINERÍA", COL.violet, t);
  puff(g, 600, h - 196, t, "rgba(201,166,255,0.35)", 3);
  belt(g, pts(630, h - 90, w - 20, h - 90), t, ["#e9f2ff"], 50, 40);
  label(g, "POLÍMERO", w - 80, h - 120, COL.text, 12);
}

/** The sun crossing the sky: panels by day charge a battery that carries the factory at night; a jetpack hop. */
export function solar(g: G, t: number, w: number, h: number) {
  const day = (t * 0.12) % 1;
  const sunUp = day < 0.66;
  const u = sunUp ? day / 0.66 : (day - 0.66) / 0.34;
  g.fillStyle = sunUp ? "rgba(255,200,120,0.07)" : "rgba(60,60,140,0.22)";
  g.fillRect(0, 0, w, h);
  const sx = 40 + u * (w - 80);
  const sy = 150 - Math.sin(u * Math.PI) * 110;
  g.fillStyle = sunUp ? "#ffd27a" : "#b9b6ff";
  g.beginPath();
  g.arc(sx, sy, sunUp ? 16 : 11, 0, Math.PI * 2);
  g.fill();
  label(
    g,
    sunUp ? "DÍA · EL SOL PRIMERO" : "NOCHE · LA BATERÍA SOSTIENE",
    w / 2,
    24,
    sunUp ? "#ffd27a" : COL.violet,
    13,
  );
  const panelY = h - 110;
  for (let i = 0; i < 3; i++) {
    const x = 60 + i * 90;
    g.save();
    g.translate(x + 35, panelY);
    g.rotate(sunUp ? (u - 0.5) * 0.9 : 0);
    g.fillStyle = sunUp ? "rgba(79,224,255,0.55)" : "rgba(79,224,255,0.15)";
    g.fillRect(-35, -8, 70, 12);
    g.restore();
    g.fillStyle = COL.dim;
    g.fillRect(x + 32, panelY, 6, 50);
  }
  label(g, `SOLAR ${sunUp ? Math.round(Math.sin(u * Math.PI) * 120) : 0} kW`, 190, h - 30, "#ffd27a", 12);
  const charge = sunUp ? Math.min(1, u * 1.4) : 1 - u;
  machine(g, 400, h - 150, 90, 110, "BATERÍA", COL.green, t);
  g.fillStyle = COL.green;
  g.fillRect(412, h - 52 - 70 * charge, 66, 70 * charge);
  label(g, `${Math.round(charge * 100)} %`, 445, h - 165, COL.green, 12);
  cable(g, [330, h - 100], [400, h - 110], t, 20);
  machine(g, 560, h - 140, 110, 100, "FÁBRICA", COL.amber, t);
  cable(g, [490, h - 110], [560, h - 100], t, 20);
  const hop = ease(Math.abs(Math.sin(t * 0.9)));
  const fy = h - 50 - hop * 120;
  figure(g, w - 70, fy, COL.text);
  g.fillStyle = COL.amber;
  if (hop > 0.05) g.fillRect(w - 75, fy + 14, 10, 8 + Math.sin(t * 40) * 4);
  key(g, "ESP", w - 120, h - 40, hop);
  label(g, "JETPACK J-4", w - 70, h - 14, COL.amber, 11);
}
