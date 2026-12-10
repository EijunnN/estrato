import { belts as beltAnim, power, routers } from "./anim/animBasics";
import { floors, solar } from "./anim/animBuild";
import { gas, steam } from "./anim/animFluids";
import { frame, type IconLookup, NO_ICONS } from "./anim/animKit";
import { orbital } from "./anim/animOrbital";
import { drones, trains, zipline } from "./anim/animTransport";
import type { GuideAnim } from "./guides";

/** The schematic's box on the GUÍA page (canvas px). */
export const ANIM = { x: 420, y: 150, w: 820, h: 330 };

type Draw = (g: CanvasRenderingContext2D, t: number, w: number, h: number, icons: IconLookup) => void;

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
 * Draw guide `anim` at time `t` (s) into the box at (x, y): an opaque blueprint backdrop and a looping
 * mini-simulation with the real 3D renders of the machines and items (`icons`, the menu's cache), redrawn every
 * frame while the page is open (60 FPS).
 */
export function drawGuideAnim(
  g: CanvasRenderingContext2D,
  anim: GuideAnim,
  t: number,
  icons: IconLookup = NO_ICONS,
  box = ANIM,
) {
  g.save();
  g.translate(box.x, box.y);
  g.beginPath();
  g.rect(0, 0, box.w, box.h);
  g.clip();
  frame(g, box.w, box.h);
  DRAW[anim](g, t, box.w, box.h, icons);
  g.restore();
}
