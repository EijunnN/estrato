import { isRoof, isWall, pieceHalf, type StructureType, toWorld } from "../../../../shared/data/structures";
import type { MapSource } from "../MapSource";
import type { MapView, Point } from "../mapView";

type G = CanvasRenderingContext2D;
const _a: Point = { x: 0, y: 0 };
const PIECE_FILL: Partial<Record<StructureType, string>> = {
  roof: "rgba(170,204,224,0.045)",
  skylight_roof: "rgba(113,218,237,0.06)",
  stairs: "rgba(255,193,96,0.56)",
  pillar: "#98c5ce",
  ramp: "rgba(201,178,122,0.22)",
  walkway: "rgba(224,165,74,0.45)",
};
/** Foundations and ramps as faint gray squares, walkways amber strips, walls (of every kind) light lines: the floor. */
export function drawStructures(g: G, v: MapView, src: MapSource) {
  for (const s of src.feeds.structures()) {
    const [hx, hz] = pieceHalf(s.type);
    g.beginPath();
    for (let k = 0; k < 4; k++) {
      const [x, z] = toWorld(s, k === 0 || k === 3 ? -hx : hx, k < 2 ? -hz : hz);
      v.toScreen(x, z, _a);
      g.lineTo(_a.x, _a.y);
    }
    g.closePath();
    g.fillStyle = isWall(s.type) ? "rgba(214,228,236,0.85)" : (PIECE_FILL[s.type] ?? "rgba(154,163,173,0.2)");
    g.strokeStyle = isRoof(s.type) ? "rgba(168,223,246,0.16)" : "rgba(154,163,173,0.35)";
    g.lineWidth = 1;
    g.fill();
    if (!isWall(s.type)) g.stroke();
    if (s.type === "stairs") {
      g.beginPath();
      for (const [lx, lz] of [
        [-1, 0],
        [0, 2],
        [1, 0],
      ] as const) {
        const [x, z] = toWorld(s, lx, lz);
        v.toScreen(x, z, _a);
        g.lineTo(_a.x, _a.y);
      }
      g.strokeStyle = "#ffdb94";
      g.stroke();
    }
  }
}
