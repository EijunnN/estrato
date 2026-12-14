import { t as tr } from "../../../../shared/i18n/t";
import {
  along,
  COL,
  cable,
  ease,
  type IconLookup,
  label,
  machine,
  type P,
  pathLength,
  polyline,
  pts,
  sprite,
} from "./animKit";
import { figure, key, water } from "./animProps";

type G = CanvasRenderingContext2D;

/** High-voltage towers 120 m apart; the player hangs on the zipline (F), hops to the next span at each tower. */
export function zipline(g: G, t: number, w: number, h: number, icons: IconLookup) {
  const xs = [70, 300, 530, w - 60];
  for (const x of xs) sprite(g, icons, "power_tower", x, 170, 230);
  const spans = xs.slice(1).map((x, i) => cable(g, [xs[i]!, 76], [x, 76], t, 50));
  label(g, tr("holoGuide.aSpan120"), 185, 34, COL.amber, 12);
  const all = spans.flat();
  const [px, py] = along(all, ((t * 0.12) % 1) * pathLength(all));
  sprite(g, icons, "zipline", px, py + 8, 34);
  polyline(g, pts(px, py + 14, px, py + 22), COL.text, 2);
  figure(g, px, py + 52, COL.text);
  key(g, "F", 70, h - 60, (t % 4) / 4 < 0.2 ? 1 : 0.25);
  label(g, tr("holoGuide.aHook"), 94, h - 59, COL.amber, 12, "left");
  label(g, tr("holoGuide.aAutoHop"), w / 2 + 60, h - 12, COL.dim, 11);
}

/** A sending port and a receiving port on one channel; the drone flies the cargo over and back. */
export function drones(g: G, t: number, w: number, h: number, icons: IconLookup) {
  const a: P = [130, h - 70];
  const b: P = [w - 150, h - 70];
  machine(g, a[0] - 80, a[1] - 60, 160, 110, tr("holoGuide.aSend"), COL.cyan, t, { item: "drone_port", icons });
  machine(g, b[0] - 80, b[1] - 60, 160, 110, tr("holoGuide.aReceive"), COL.amber, t, { item: "drone_port", icons });
  const leg = (t * 0.22) % 2;
  const out = leg < 1;
  const u = ease(out ? leg : leg - 1);
  const [fx, tx] = out ? [a[0], b[0]] : [b[0], a[0]];
  const x = fx + (tx - fx) * u;
  const y = a[1] - 80 - Math.sin(u * Math.PI) * 140;
  const arc: P[] = [
    [a[0], a[1] - 80],
    [(a[0] + b[0]) / 2, a[1] - 230],
    [b[0], b[1] - 80],
  ];
  polyline(g, arc, "rgba(79,224,255,0.25)", 2, [6, 8], -t * 30);
  if (out) sprite(g, icons, "ferrite_ingot", x, y + 30, 30);
  sprite(g, icons, "drone", x, y + Math.sin(t * 5) * 3, 80);
  label(g, out ? tr("holoGuide.aInFlight") : tr("holoGuide.aReturn"), w / 2, 26, out ? COL.amber : COL.cyan, 13);
}

/** Two stations, a bridge over water on piers, the train shuttling: load, travel, unload. */
export function trains(g: G, t: number, w: number, h: number, icons: IconLookup) {
  const rail = h - 100;
  water(g, 250, rail + 20, 320, h - rail - 20, t);
  for (let x = 280; x < 560; x += 70) {
    g.fillStyle = "rgba(170,222,236,0.35)";
    g.fillRect(x, rail + 4, 10, h - rail);
  }
  polyline(g, pts(20, rail, w - 20, rail), COL.dim, 4);
  polyline(g, pts(20, rail + 8, w - 20, rail + 8), COL.dim, 2, [4, 10]);
  label(g, tr("holoGuide.aBridge"), 410, h - 14, COL.water, 11);
  machine(g, 20, rail - 130, 140, 120, tr("holoGuide.aLoad"), COL.cyan, t, { item: "train_station", icons });
  machine(g, w - 160, rail - 130, 140, 120, tr("holoGuide.aUnload"), COL.amber, t, { item: "train_station", icons });
  const cycle = (t * 0.1) % 1;
  const phase = cycle < 0.15 ? 0 : cycle < 0.5 ? 1 : cycle < 0.65 ? 2 : 3;
  const run =
    phase === 1 ? ease((cycle - 0.15) / 0.35) : phase === 3 ? 1 - ease((cycle - 0.65) / 0.35) : phase === 2 ? 1 : 0;
  const x = 240 + run * (w - 480);
  const full = phase === 1 || (phase === 0 && cycle > 0.08) || (phase === 2 && cycle < 0.58);
  if (full) for (let i = 0; i < 3; i++) sprite(g, icons, "steel_beam", x - 30 + i * 30, rail - 76, 30);
  sprite(g, icons, "train", x, rail - 30, 130);
  key(g, "E", x, rail - 110, 0.3);
  const lines = ["aLineLoading", "aLineRunning", "aLineUnloading", "aLineReturn"] as const;
  label(g, tr(`holoGuide.${lines[phase]!}`), w / 2, 26, COL.cyan, 13);
}
