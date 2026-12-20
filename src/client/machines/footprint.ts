import { boardingLadders } from "../../client/world/physics/pump";
import type { MachineType } from "../../shared/data/machines";
import { heightOf } from "../../shared/data/ports";
import type { MachineState } from "../../shared/net/protocol";
import { controlRoom } from "../grid/room";
import { decks } from "../petro/access/decks";
import type { CylinderCollider } from "../world/physics/Colliders";
import { hydroColliders, pumpColliders } from "../world/physics/pump";
import { MACHINE_PARTS, machineGeometry } from "./machineLibrary";
import { type bodyOf, walkable } from "./shape/body";

/** Height band (m above the machine's ground point) a walking player can bump into. */
const LOW = 0.05;
const HIGH = 2.2;

/** A machine-space rectangle: center (cx, cz) and half sizes (hx, hz). */
export interface Footprint {
  cx: number;
  cz: number;
  hx: number;
  hz: number;
}

/** Machines that are a deck to step onto, not a body to walk around: [radius, height of the deck] (m). */
const WALK_ON: Partial<Record<MachineType, [number, number]>> = { grav_lift: [1.62, 0.2], hover_pad: [3.05, 0.25] };

const cache = new Map<MachineType, Footprint>();

/**
 * The rectangle around a machine's body at body height, measured from its model
 * (machines.glb must be loaded), so its collider matches what you see: the
 * walls, corners and mouths stop the player, the buried skirt and anything
 * overhead (pole arms, roofs) do not widen it.
 */
export function footprint(type: MachineType): Footprint {
  const known = cache.get(type);
  if (known) return known;
  const pos = machineGeometry(MACHINE_PARTS[type][0]).getAttribute("position");
  let x0 = Number.POSITIVE_INFINITY;
  let x1 = Number.NEGATIVE_INFINITY;
  let z0 = Number.POSITIVE_INFINITY;
  let z1 = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < LOW || y > HIGH) continue;
    x0 = Math.min(x0, pos.getX(i));
    x1 = Math.max(x1, pos.getX(i));
    z0 = Math.min(z0, pos.getZ(i));
    z1 = Math.max(z1, pos.getZ(i));
  }
  const f = { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 };
  cache.set(type, f);
  return f;
}

export function machineColliders(m: MachineState, y: number, body?: ReturnType<typeof bodyOf>) {
  if (m.type === "control_room") return controlRoom(m, y);
  if (m.type === "hydro") return hydroColliders(m, y);
  if (m.type === "pump") return pumpColliders(m, y);
  if (!WALK_ON[m.type] && body?.patches.length) {
    const boarding = boardingLadders(m, y);
    let parts: CylinderCollider[] | undefined;
    const { x, z, rot } = m;
    return [
      ...boarding,
      {
        x,
        z,
        radius: body.radius,
        bottom: y - 1,
        top: y + heightOf(m),
        parts() {
          if (!parts) {
            parts = decks(m, y);
            if (!parts.length) parts = walkable(body, { x, z, rot }, y);
          }
          return parts;
        },
      },
    ];
  }
  return [machineCollider(m, y)];
}

/** Single solid machines use their rotated footprint. */
export function machineCollider(
  m: Pick<MachineState, "type" | "x" | "z" | "rot" | "floors">,
  y: number,
): CylinderCollider {
  const deck = WALK_ON[m.type];
  if (deck) return { x: m.x, z: m.z, radius: deck[0], bottom: y - 1, top: y + deck[1], full: true };
  const f = footprint(m.type);
  const cos = Math.cos(m.rot);
  const sin = Math.sin(m.rot);
  return {
    x: m.x + f.cx * cos + f.cz * sin,
    z: m.z - f.cx * sin + f.cz * cos,
    radius: Math.hypot(f.hx, f.hz),
    bottom: y - 1,
    top: y + heightOf(m),
    box: { hx: f.hx, hz: f.hz, cos, sin },
  };
}
