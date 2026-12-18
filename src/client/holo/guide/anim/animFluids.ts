import { t as tr } from "../../../../shared/i18n/t";
import { belt, COL, type IconLookup, label, machine, pipe, polyline, pts, sprite } from "./animKit";
import { bolt, figure, puff, water } from "./animProps";

type G = CanvasRenderingContext2D;

/** One water outlet, two branches and the common electricity return. */
export function steam(g: G, t: number, w: number, h: number, icons: IconLookup) {
  const mid = h / 2;
  water(g, 0, mid + 28, 192, h - mid - 28, t);
  machine(g, 38, mid - 49, 120, 98, tr("holoGuide.aPump"), COL.water, t, { item: "pump", icons });
  label(g, "−45 kW", 98, mid + 69, COL.text, 13);
  pipe(g, pts(158, mid, 314, mid), t, COL.water);
  label(g, "120 L/min", 230, mid - 19, COL.water, 12);
  sprite(g, icons, "pipe", 314, mid, 42);
  for (const y of [86, h - 86]) {
    pipe(g, pts(314, mid, 314, y, 518, y), t, COL.water);
    label(g, "60 L/min", 413, y - 18, COL.water, 12);
    belt(g, pts(445, y + 42, 518, y + 42), t, { items: ["coal"], icons, speed: 40, gap: 31 });
    label(g, tr("holoGuide.aCoal"), 402, y + 42, COL.amber, 11);
    machine(g, 518, y - 48, 138, 104, tr("holoGuide.aTurbine"), COL.amber, t, { item: "turbine", icons });
    puff(g, 630, y - 48, t, "rgba(235,245,255,0.5)", 4);
    polyline(g, pts(656, y, w - 52, y, w - 52, h - 15), COL.amber, 2);
    label(g, "720 kW", 712, y - 17, COL.amber, 13);
  }
  polyline(g, pts(w - 52, h - 15, 98, h - 15, 98, mid + 83), COL.amber, 2);
  bolt(g, w - 52, mid, COL.amber, 1.3);
  label(g, tr("holoGuide.aPumpTurb"), 189, 34, COL.water, 13);
  label(g, tr("holoGuide.aSteamOut"), 377, h - 34, COL.amber, 13);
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
