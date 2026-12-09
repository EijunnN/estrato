import { belts as beltAnim, floors, power, routers } from "./animBasics";
import { gas, solar, steam } from "./animFluids";
import { frame } from "./animKit";
import { drones, orbital, trains, zipline } from "./animTransport";
import type { GuideAnim } from "./guides";

/** The schematic's box on the GUÍA page (canvas px). */
export const ANIM = { x: 420, y: 150, w: 820, h: 330 };

type Draw = (g: CanvasRenderingContext2D, t: number, w: number, h: number) => void;

const DRAW: Record<GuideAnim, Draw> = {
  power,
  belts: beltAnim,
  routers,
  floors,
  steam,
  gas,
  solar,
  zipline,
  drones,
  trains,
  orbital,
};

/**
 * Draw guide `anim` at time `t` (s) into the box at (x, y): a blueprint grid and a looping mini-simulation, redrawn
 * every frame while the page is open (60 FPS).
 */
export function drawGuideAnim(g: CanvasRenderingContext2D, anim: GuideAnim, t: number, box = ANIM) {
  g.save();
  g.translate(box.x, box.y);
  g.beginPath();
  g.rect(0, 0, box.w, box.h);
  g.clip();
  frame(g, box.w, box.h);
  DRAW[anim](g, t, box.w, box.h);
  g.restore();
}
