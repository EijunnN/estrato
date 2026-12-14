import type { ItemId } from "../../../../shared/data/items";
import { t as tr } from "../../../../shared/i18n/t";
import { belt, COL, cable, clamp01, ease, type IconLookup, label, machine, pipe, pts, sprite } from "./animKit";
import { water } from "./animProps";

type G = CanvasRenderingContext2D;
/** The orbital module's recipe, one lane each, and the Phase 4 cargo the nexus seals and launches. */
const FEEDS: Array<[number, ItemId]> = [
  [115, "heavy_frame"],
  [160, "steel_beam"],
  [205, "circuit"],
];
const CARGO: readonly ItemId[] = ["orbital_module", "propulsion_core", "heavy_frame", "quantum_cpu"];

/** Fuel rods into the reactor cooled by two pumps; three 90° belts into the manufacturer; modules to the nexus, launch. */
export function orbital(g: G, t: number, w: number, h: number, icons: IconLookup) {
  water(g, 0, h - 46, 200, 46, t);
  pipe(g, pts(75, h - 90, 75, 160), t, COL.water);
  pipe(g, pts(155, h - 90, 155, 160), t, COL.water);
  machine(g, 40, h - 100, 70, 60, "", COL.water, t, { item: "pump", icons });
  machine(g, 120, h - 100, 70, 60, "", COL.water, t, { item: "pump", icons });
  label(g, tr("holoGuide.aCooling"), 115, h - 112, COL.water, 10);
  belt(g, pts(0, 70, 54, 70), t, { items: ["fuel_rod"], icons, speed: 30, gap: 30 });
  label(g, tr("holoGuide.aRods"), 26, 44, "#5cff6a", 10);
  machine(g, 60, 20, 140, 140, tr("holoGuide.aReactor"), "#5cff6a", t, { item: "reactor", icons, io: "in" });
  cable(g, [200, 60], [300, 90], t, 20);
  const mx = 300;
  for (const [i, [y, id]] of FEEDS.entries())
    belt(g, pts(212 + i * 32, h + 10, 212 + i * 32, y, mx - 6, y), t + i, {
      items: [id],
      icons,
      speed: 40,
      gap: 34,
      size: 22,
    });
  machine(g, mx, 70, 160, 170, tr("holoGuide.aManufacturer"), COL.violet, t, {
    item: "manufacturer",
    icons,
    io: "both",
  });
  const nx = w - 180;
  belt(g, pts(mx + 166, 145, nx - 6, 145), t, { items: ["orbital_module"], icons, speed: 50, gap: 44 });
  label(g, tr("holoGuide.aModules"), (mx + 160 + nx) / 2, 118, COL.violet, 11);
  machine(g, nx, 70, 120, 150, tr("holoGuide.aNexus"), COL.cyan, t, { item: "nexus", icons, io: "in" });
  const launch = (t * 0.2) % 1;
  const rise = ease(clamp01((launch - 0.3) / 0.7));
  if (launch > 0.15) {
    const grad = g.createLinearGradient(0, 0, 0, 70);
    grad.addColorStop(0, "rgba(79,224,255,0)");
    grad.addColorStop(1, "rgba(79,224,255,0.8)");
    g.fillStyle = grad;
    g.fillRect(nx + 53, 70 - 70 * Math.max(rise, 0.2), 14, 70 * Math.max(rise, 0.2));
    g.globalAlpha = 1 - rise * 0.7;
    sprite(g, icons, "orbital_module", nx + 60, 56 - rise * 60, 34);
    g.globalAlpha = 1;
  }
  label(g, tr("holoGuide.aCargo4"), 560, h - 68, COL.amber, 11);
  CARGO.forEach((id, i) => {
    sprite(g, icons, id, 494 + i * 44, h - 36, 40);
  });
  label(g, tr("holoGuide.aSeal"), nx + 60, h - 40, COL.amber, 12);
  label(g, tr("holoGuide.aToOrbit"), nx + 60, h - 22, COL.amber, 12);
}
