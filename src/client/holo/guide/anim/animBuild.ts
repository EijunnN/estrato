import { t as tr } from "../../../../shared/i18n/t";
import { belt, COL, cable, ease, type IconLookup, label, machine, polyline, pts, sprite } from "./animKit";
import { figure, key } from "./animProps";

type G = CanvasRenderingContext2D;

/** Side view: slabs on footings over a slope, a ramp, a wall and a lift carrying ingots up a floor. */
export function floors(g: G, t: number, w: number, h: number, icons: IconLookup) {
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
    g.lineWidth = 1;
    g.strokeRect(x + 0.5, top + 0.5, 99, 13);
    g.fillStyle = "rgba(79,224,255,0.1)";
    g.fillRect(x + 40, top + 14, 20, slope(x + 50) - top - 14);
  }
  sprite(g, icons, "foundation", 150, top + 52, 56);
  label(g, tr("holoGuide.aFoundations"), 250, top + 50, COL.cyan, 11, "left");
  polyline(g, pts(440, top, 560, top - 60), COL.cyan, 10);
  sprite(g, icons, "ramp", 520, top + 4, 50);
  label(g, tr("holoGuide.aRamp"), 470, top - 52, COL.cyan, 11);
  const up = top - 120;
  g.fillStyle = "rgba(201,166,255,0.18)";
  g.fillRect(560, up + 14, 16, top - up - 14);
  g.fillRect(560, up, 220, 14);
  g.strokeStyle = COL.violet;
  g.strokeRect(560.5, up + 0.5, 219, 13);
  sprite(g, icons, "wall", 640, up + 66, 64);
  label(g, tr("holoGuide.aWallFloor"), 680, up - 14, COL.violet, 11, "left");
  belt(g, pts(60, top - 12, 290, top - 12), t, { items: ["ferrite_ingot"], icons, speed: 50, gap: 40 });
  machine(g, 290, up - 30, 80, top - up + 30, tr("holoGuide.aLift"), COL.amber, t, { item: "lift", icons });
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.4 + i / 3) % 1;
    g.globalAlpha = Math.min(1, (1 - u) * 6, u * 6);
    sprite(g, icons, "ferrite_ingot", 330, top - 22 - u * (top - up - 10), 24);
  }
  g.globalAlpha = 1;
  belt(g, pts(370, up - 12, 560, up - 12, 780, up - 12), t, { items: ["ferrite_ingot"], icons, speed: 50, gap: 40 });
  const walk = ease((t * 0.25) % 1);
  figure(g, 440 + walk * 120, top - 16 - walk * 60, COL.text);
}

/** The sun crossing the sky: panels by day charge a battery that carries the factory at night; a jetpack hop. */
export function solar(g: G, t: number, w: number, h: number, icons: IconLookup) {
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
  const head = sunUp ? tr("holoGuide.aDay") : tr("holoGuide.aNight");
  label(g, head, w / 2, 24, sunUp ? "#ffd27a" : COL.violet, 13);
  const panelY = h - 100;
  for (let i = 0; i < 3; i++) {
    g.globalAlpha = sunUp ? 0.55 + 0.45 * Math.sin(u * Math.PI) : 0.35;
    sprite(g, icons, "solar", 80 + i * 95, panelY, 96);
  }
  g.globalAlpha = 1;
  label(
    g,
    tr("holoGuide.aSolar", { n: sunUp ? Math.round(Math.sin(u * Math.PI) * 120) : 0 }),
    175,
    h - 30,
    "#ffd27a",
    12,
  );
  const charge = sunUp ? Math.min(1, u * 1.4) : 1 - u;
  machine(g, 390, h - 170, 100, 130, tr("holoGuide.aBattery"), COL.green, t, { item: "battery", icons });
  g.strokeStyle = COL.green;
  g.lineWidth = 1;
  g.strokeRect(496.5, h - 160.5, 10, 100);
  g.fillStyle = COL.green;
  g.fillRect(498, h - 62 - 97 * charge, 7, 97 * charge);
  label(g, `${Math.round(charge * 100)} %`, 440, h - 184, COL.green, 12);
  cable(g, [320, h - 110], [390, h - 120], t, 20);
  machine(g, 560, h - 160, 120, 120, tr("holoGuide.aFactory"), COL.amber, t, { item: "assembler", icons });
  cable(g, [507, h - 120], [560, h - 110], t, 20);
  const hop = ease(Math.abs(Math.sin(t * 0.9)));
  const fy = h - 50 - hop * 120;
  sprite(g, icons, "jetpack", w - 84, fy - 10, 34);
  figure(g, w - 64, fy, COL.text);
  g.fillStyle = COL.amber;
  if (hop > 0.05) g.fillRect(w - 89, fy + 6, 10, 8 + Math.sin(t * 40) * 4);
  key(g, tr("holoGuide.aSpaceKey"), w - 120, h - 40, hop);
  label(g, tr("holoGuide.aJetpack"), w - 64, h - 14, COL.amber, 11);
}
