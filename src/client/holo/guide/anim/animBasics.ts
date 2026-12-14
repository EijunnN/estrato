import type { ItemId } from "../../../../shared/data/items";
import { t as tr } from "../../../../shared/i18n/t";
import { belt, COL, cable, clamp01, ease, type IconLookup, label, machine, type P, pts, sprite } from "./animKit";
import { bolt, key, puff } from "./animProps";

type G = CanvasRenderingContext2D;
const FUELS: readonly ItemId[] = ["branches", "logs", "coal"];

/** Extractor on a ferrite deposit, cabled to a generator fed branches, logs or coal (E); ore fills the hopper. */
export function power(g: G, t: number, w: number, h: number, icons: IconLookup) {
  const ground = h - 56;
  g.fillStyle = "rgba(90,70,50,0.35)";
  g.fillRect(0, ground, w, 56);
  g.fillStyle = "rgba(255,138,58,0.55)";
  g.beginPath();
  g.ellipse(180, ground + 8, 90, 14, 0, 0, Math.PI * 2);
  g.fill();
  label(g, tr("holoGuide.aDeposit"), 180, ground + 34, "#ff8a3a");
  const drill = Math.sin(t * 20) * 4;
  g.fillStyle = COL.cyan;
  g.fillRect(176, ground - 6 + drill, 8, 18);
  machine(g, 110, ground - 170, 140, 170, tr("holoGuide.aExtractor"), COL.cyan, t, { item: "extractor", icons });
  const fill = (t * 0.15) % 1;
  g.strokeStyle = "rgba(255,138,58,0.6)";
  g.lineWidth = 1;
  g.strokeRect(86.5, ground - 110.5, 12, 90);
  g.fillStyle = "rgba(255,138,58,0.85)";
  g.fillRect(88, ground - 22 - 87 * fill, 9, 87 * fill);
  sprite(g, icons, "ferrite_ore", 92, ground - 128, 26);
  label(g, `${Math.floor(fill * 60)}/60`, 92, ground - 8, "#ff8a3a", 10);
  machine(g, 560, ground - 160, 170, 160, tr("holoGuide.aGenerator"), COL.amber, t, { item: "generator", icons });
  puff(g, 712, ground - 168, t, "rgba(120,130,140,0.55)");
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.35 + i / 3) % 1;
    g.globalAlpha = Math.min(1, (1 - u) * 5);
    sprite(g, icons, FUELS[i]!, 420 + u * 140, ground - 36, 30);
  }
  g.globalAlpha = 1;
  const pulse = (t * 0.35) % (1 / 3) < 0.08 ? 1 : 0.25;
  key(g, "E", 400, ground - 84, pulse);
  label(g, tr("holoGuide.aLoadFuel"), 420, ground - 83, COL.amber, 11, "left");
  label(g, tr("holoGuide.aFuels"), 490, ground - 10, COL.amber, 10);
  cable(g, [250, ground - 150], [560, ground - 130], t, 40);
  label(g, tr("holoGuide.aCableSpan"), 400, ground - 190, COL.amber, 11);
  bolt(g, 645, ground - 182, COL.amber, 1.3);
  const load = 0.55 + 0.25 * Math.sin(t * 0.8);
  g.fillStyle = "rgba(255,255,255,0.12)";
  g.fillRect(590, 34, 180, 10);
  g.fillStyle = COL.green;
  g.fillRect(590, 34, 180 * load, 10);
  label(g, tr("holoGuide.aGrid", { n: Math.round(load * 240) }), 680, 22, COL.green, 11);
}

/** A belt from a storage OUT into a smelter IN, switching between a curve and a 90° run; E plucks an ore off it. */
export function belts(g: G, t: number, w: number, _h: number, icons: IconLookup) {
  const straight = Math.floor(t / 4) % 2 === 0;
  machine(g, 40, 50, 140, 120, tr("holoGuide.aStorage"), COL.cyan, t, { item: "storage", icons, io: "out" });
  machine(g, w - 200, 170, 150, 130, tr("holoGuide.aSmelter"), COL.amber, t, { item: "smelter", icons, io: "in" });
  const a: P = [186, 100];
  const b: P = [w - 206, 225];
  const path: P[] = straight
    ? [a, [420, 100], [420, 225], b]
    : Array.from({ length: 24 }, (_, i): P => {
        const u = i / 23;
        return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * ease(u)];
      });
  belt(g, path, t, { items: ["ferrite_ore"], icons });
  key(g, "T", 70, 250, straight ? 1 : 0.3);
  label(g, straight ? tr("holoGuide.aStraight") : tr("holoGuide.aCurve"), 94, 251, COL.amber, 13, "left");
  // E: one ore lifted from the belt toward the suit.
  const cyc = (t % 3) / 3;
  const [ix, iy] = straight ? [420, 170] : [430, 160];
  key(g, "E", ix + 70, iy - 40, cyc < 0.3 ? 1 : 0.2);
  if (cyc > 0.15) {
    const u = clamp01((cyc - 0.15) / 0.4);
    g.globalAlpha = 1 - u;
    sprite(g, icons, "ferrite_ore", ix + u * 60, iy - u * 70, 34);
    label(g, "+1", ix + 24 + u * 60, iy - 16 - u * 70, COL.green, 13);
    g.globalAlpha = 1;
  }
  label(g, tr("holoGuide.aBeltFlow"), w / 2, 26, COL.dim, 12);
}

const MIXED: readonly ItemId[] = ["ferrite_ingot", "copper_ingot", "coal"];

/** A splitter dealing one line to three in turns, and a smart splitter sending ferrite one way and the overflow aside. */
export function routers(g: G, t: number, w: number, h: number, icons: IconLookup) {
  belt(g, pts(0, 155, 134, 155), t, { items: MIXED, icons });
  machine(g, 140, 110, 110, 110, tr("holoGuide.aSplitter"), COL.cyan, t, { item: "splitter", icons, io: "both" });
  const turn = Math.floor(t * 1.5) % 3;
  const outs: P[][] = [
    pts(256, 130, 320, 130, 320, 60, 390, 60),
    pts(256, 155, 390, 155),
    pts(256, 180, 320, 180, 320, 260, 390, 260),
  ];
  outs.forEach((o, i) => {
    belt(g, o, t + i * 0.3, { items: [MIXED[i]!], icons, speed: 50, gap: 40 });
    label(g, tr("holoGuide.aOutN", { n: i + 1 }), 430, o[o.length - 1]![1], i === turn ? COL.green : COL.dim, 11);
  });
  label(g, tr("holoGuide.aTurns"), 195, 96, COL.cyan, 11);
  const x0 = w - 330;
  belt(g, pts(x0 - 20, 155, x0 + 74, 155), t, { items: MIXED, icons });
  machine(g, x0 + 80, 110, 120, 110, tr("holoGuide.aSmart"), COL.violet, t, {
    item: "smart_splitter",
    icons,
    io: "both",
  });
  belt(g, pts(x0 + 206, 135, x0 + 300, 135, x0 + 300, 50), t, { items: ["ferrite_ingot"], icons });
  label(g, tr("holoGuide.aFerIngot"), x0 + 282, 30, COL.amber, 11, "right");
  const rest: readonly ItemId[] = ["copper_ingot", "coal"];
  belt(g, pts(x0 + 206, 180, x0 + 300, 180, x0 + 300, h - 40), t, { items: rest, icons, speed: 40, gap: 44 });
  label(g, tr("holoGuide.aOverflow"), x0 + 300, h - 18, COL.violet, 11);
  label(g, tr("holoGuide.aRule"), x0 + 140, 96, COL.violet, 11);
}
