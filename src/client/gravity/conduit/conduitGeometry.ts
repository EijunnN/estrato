import type * as THREE from "three";
import { type BeltPath, type Heightfield, pointAt } from "../../../shared/rules/beltCurve";
import { assemble, type Frame, frames, part, pillars, sweep } from "../../belts/beltGeometry";

/** A gravitational conduit: how high over the rail its items float, and its hoops (spacing, radius, sides). */
export const CONDUIT = { FLOAT: 0.3, HOOP_EVERY: 2, HOOP_RADIUS: 0.42, HOOP_SIDES: 12 };

const _p = { x: 0, y: 0, z: 0 };
const _t = { x: 0, y: 0, z: 1 };

/**
 * The frames of a hoop around the path `d` meters along it: a ring in the plane across the conduit, centered where
 * the items float. Swept like a belt, with the conduit's own direction as each frame's side and the ring's radius as
 * its up, so a profile comes out as the hoop's section.
 */
function hoop(path: BeltPath, d: number): Frame[] {
  pointAt(path, d, _p, _t);
  const l = Math.hypot(_t.x, _t.y, _t.z) || 1;
  const t = { x: _t.x / l, y: _t.y / l, z: _t.z / l };
  const h = Math.hypot(t.x, t.z) || 1;
  const side = { x: -t.z / h, y: 0, z: t.x / h };
  const up = { x: side.y * t.z - side.z * t.y, y: side.z * t.x - side.x * t.z, z: side.x * t.y - side.y * t.x };
  const { FLOAT, HOOP_RADIUS: r, HOOP_SIDES: n } = CONDUIT;
  return Array.from({ length: n + 1 }, (_, k) => {
    const a = (k / n) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const out = { x: side.x * c + up.x * s, y: side.y * c + up.y * s, z: side.z * c + up.z * s };
    const p = {
      x: _p.x + up.x * FLOAT + out.x * r,
      y: _p.y + up.y * FLOAT + out.y * r,
      z: _p.z + up.z * FLOAT + out.z * r,
    };
    return { p, side: t, up: out };
  });
}

/**
 * A conduit along `path`, nothing like a belt: no band, but an open channel. Group 0 glows (the guide strip down
 * the middle of the rail and the lining inside every hoop; UV v in tiles along the conduit, so a pulse scrolling
 * down the strip lights each hoop as it passes through); group 1 is dark metal: the base rail, two thin guide rails
 * at the height the items float, the hoop frames joining them every 2 m, and the stands down to the ground.
 */
export function conduitGeometry(path: BeltPath, ground: Heightfield): THREE.BufferGeometry {
  const fs = frames(path);
  const glow = part();
  const metal = part();
  const { FLOAT, HOOP_EVERY, HOOP_RADIUS: r, HOOP_SIDES } = CONDUIT;
  sweep(
    glow,
    fs,
    path.dist,
    [
      [0.07, -0.02],
      [-0.07, -0.02],
    ],
    false,
  );
  sweep(metal, fs, path.dist, [
    [-0.17, -0.1],
    [0.17, -0.1],
    [0.24, -0.025],
    [-0.24, -0.025],
  ]);
  for (const s of [-1, 1]) {
    const x = s * r;
    sweep(metal, fs, path.dist, [
      [x - 0.022, FLOAT - 0.022],
      [x + 0.022, FLOAT - 0.022],
      [x + 0.022, FLOAT + 0.022],
      [x - 0.022, FLOAT + 0.022],
    ]);
  }
  const hoops = Math.max(1, Math.round(path.length / HOOP_EVERY));
  for (let k = 0; k < hoops; k++) {
    const d = ((k + 0.5) * path.length) / hoops;
    const ring = hoop(path, d);
    const around = ring.map((_, i) => (i / HOOP_SIDES) * Math.PI * 2 * r);
    sweep(metal, ring, around, [
      [-0.045, -0.03],
      [0.045, -0.03],
      [0.045, 0.03],
      [-0.045, 0.03],
    ]);
    // The lining faces in, a hair off the frame; one v for the whole ring: the strip's pulse reaches it all at once.
    const lining = [
      [-0.02, -0.036],
      [0.02, -0.036],
    ] as Array<[number, number]>;
    sweep(
      glow,
      ring,
      ring.map(() => d),
      lining,
      false,
    );
  }
  pillars(metal, path, ground);
  return assemble([glow, metal]);
}
