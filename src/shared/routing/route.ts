import { type BeltPath, beltPath, type Heightfield, type PortEnd } from "../rules/beltCurve";
import { straightPath } from "./straightPath";

/** How a belt or pipe runs between its two ends: a smooth curve, or square runs with 90° bends. */
export type RouteStyle = "curve" | "straight";

/** Why a 90° belt or pipe cannot be laid between two mouths. */
export const NO_SQUARE_ROUTE = "Sin trazado a 90° entre esas bocas (T: Curvo)";
/** A support aimed this close (m) to the line out of the mouth it continues from lands right on it. */
export const AXIS_SNAP = 1.2;

/** The path of style `style` (a curve when left out) from `a` to `b`, as client and server both measure it. */
export function routePath(a: PortEnd, b: PortEnd, ground: Heightfield, style?: RouteStyle): BeltPath | null {
  return style === "straight" ? straightPath(a, b, ground) : beltPath(a, b, ground);
}

/**
 * Where a support aimed at (x, z) goes on from mouth `from`, and its turn (its input facing back along the run):
 * a curve's faces the mouth; a 90° one lands on the mouth's line when near it and squares up with its axes (on
 * along the mouth's way, or across it when aimed more to the side).
 */
export function supportSpot(
  from: PortEnd,
  x: number,
  z: number,
  style?: RouteStyle,
): { x: number; z: number; rot: number } {
  if (style !== "straight") return { x, z, rot: Math.atan2(x - from.x, z - from.z) };
  const l = Math.hypot(from.dx, from.dz) || 1;
  const [ux, uz] = [from.dx / l, from.dz / l];
  const du = (x - from.x) * ux + (z - from.z) * uz;
  let dv = (x - from.x) * -uz + (z - from.z) * ux;
  if (Math.abs(dv) < AXIS_SNAP) dv = 0;
  const along = Math.abs(du) >= Math.abs(dv);
  const [dx, dz] = along ? [ux, uz] : [-uz * Math.sign(dv), ux * Math.sign(dv)];
  return { x: from.x + du * ux - dv * uz, z: from.z + du * uz + dv * ux, rot: Math.atan2(dx, dz) + 0 }; // (+0: never -0)
}

/**
 * A mouth that faces no way of its own (a pipe support's ring) squared up for a 90° run toward `other`: along
 * whichever axis of `other` (or of the world, if `other` is such a ring too) points back toward it best.
 */
export function squareFacing(end: PortEnd, other: PortEnd, otherFree: boolean): PortEnd {
  const l = Math.hypot(other.dx, other.dz) || 1;
  const [ux, uz] = otherFree ? [1, 0] : [other.dx / l, other.dz / l];
  const tx = other.x - end.x;
  const tz = other.z - end.z;
  const axes: Array<[number, number]> = [
    [ux, uz],
    [-ux, -uz],
    [-uz, ux],
    [uz, -ux],
  ];
  let best = axes[0] ?? [1, 0];
  for (const ax of axes) if (ax[0] * tx + ax[1] * tz > best[0] * tx + best[1] * tz) best = ax;
  return { ...end, dx: best[0], dz: best[1] };
}
