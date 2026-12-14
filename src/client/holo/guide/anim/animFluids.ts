import { t as tr } from "../../../../shared/i18n/t";
import { belt, COL, type IconLookup, label, machine, pipe, polyline, pts, sprite } from "./animKit";
import { bolt, figure, puff, water } from "./animProps";

type G = CanvasRenderingContext2D;

/** A tank pedestal with a level gauge (0..1) on its right edge. */
function tank(
  g: G,
  x: number,
  y: number,
  w: number,
  h: number,
  level: number,
  color: string,
  icons: IconLookup,
  t: number,
) {
  machine(g, x, y, w, h, tr("holoGuide.aTank"), COL.cyan, t, { item: "fluid_tank", icons });
  g.strokeStyle = color;
  g.lineWidth = 1;
  g.strokeRect(x + w + 5.5, y + 8.5, 9, h - 28);
  g.fillStyle = color;
  g.fillRect(x + w + 7, y + h - 21 - (h - 31) * level, 6, (h - 31) * level);
  label(g, `${Math.round(level * 100)} %`, x + w / 2, y - 10, COL.text, 11);
}

/** Pump on the water → cyan pipe → tank → turbine burning coal (steam column, 720 kW out). */
export function steam(g: G, t: number, w: number, h: number, icons: IconLookup) {
  water(g, 0, h - 70, 220, 70, t);
  machine(g, 40, h - 150, 130, 100, tr("holoGuide.aPump"), COL.water, t, { item: "pump", icons, io: "out" });
  const level = 0.45 + 0.25 * Math.sin(t * 0.6);
  tank(g, 300, 80, 110, 160, level, COL.water, icons, t);
  pipe(g, pts(176, h - 100, 250, h - 100, 250, 210, 300, 210), t, COL.water);
  pipe(g, pts(425, 190, w - 260, 190), t, COL.water);
  label(g, tr("holoGuide.aCyanPipe"), 255, h - 64, COL.water, 11);
  belt(g, pts(w - 140, h + 10, w - 140, 266), t, { items: ["coal"], icons, speed: 40, gap: 34 });
  label(g, tr("holoGuide.aCoal"), w - 118, h - 24, COL.amber, 11, "left");
  machine(g, w - 260, 80, 180, 180, tr("holoGuide.aTurbine"), COL.amber, t, { item: "turbine", icons, io: "in" });
  puff(g, w - 100, 74, t, "rgba(235,245,255,0.5)", 5);
  polyline(g, pts(w - 78, 170, w - 20, 170), COL.amber, 3);
  bolt(g, w - 40, 140, COL.amber, 1.4);
  label(g, tr("holoGuide.aSteamOut"), w - 170, 58, COL.amber, 12);
  label(g, tr("holoGuide.aPumpTurb"), 360, 26, COL.water, 13);
}

/** A toxic pocket: the masked player, a gas collector → green pipe → tank → refinery → polymer on a belt. */
export function gas(g: G, t: number, w: number, h: number, icons: IconLookup) {
  for (let i = 0; i < 7; i++) {
    const x = 60 + i * 50 + Math.sin(t * 0.7 + i) * 12;
    g.fillStyle = "rgba(182,255,58,0.08)";
    g.beginPath();
    g.ellipse(x, h - 110 + Math.cos(t + i) * 8, 90, 50, 0, 0, Math.PI * 2);
    g.fill();
  }
  label(g, tr("holoGuide.aGasPocket"), 200, 30, COL.gas, 13);
  figure(g, 56, h - 56, COL.text, true);
  sprite(g, icons, "respirator", 56, h - 128, 44);
  label(g, tr("holoGuide.aRespirator"), 60, h - 16, COL.green, 11);
  machine(g, 120, h - 180, 120, 120, tr("holoGuide.aCollector"), COL.gas, t, { item: "gas_collector", icons });
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.8 + i / 4) % 1;
    g.fillStyle = `rgba(182,255,58,${1 - u})`;
    g.beginPath();
    g.arc(180 + Math.sin(i * 2 + t) * 20, h - 184 - u * 50, 4, 0, Math.PI * 2);
    g.fill();
  }
  pipe(g, pts(240, h - 130, 300, h - 130), t, COL.gas);
  machine(g, 300, h - 190, 100, 130, tr("holoGuide.aTank"), COL.gas, t, { item: "fluid_tank", icons });
  pipe(g, pts(400, h - 130, 470, h - 130), t, COL.gas);
  label(g, tr("holoGuide.aGreenPipe"), 350, h - 36, COL.gas, 11);
  machine(g, 470, h - 210, 160, 160, tr("holoGuide.aRefinery"), COL.violet, t, { item: "refinery", icons, io: "out" });
  puff(g, 600, h - 216, t, "rgba(201,166,255,0.35)", 3);
  belt(g, pts(636, h - 140, w - 10, h - 140), t, { items: ["polymer"], icons, speed: 50, gap: 40 });
  label(g, tr("holoGuide.aPolymer"), w - 80, h - 174, COL.text, 12);
}
