import type { Pt } from "../../shared/cables/catenary";
import type { Heightfield } from "../../shared/rules/beltCurve";
import type { bodyOf } from "../machines/shape/body";
import { Colliders, type CylinderCollider } from "../world/physics/Colliders";

type Site = CylinderCollider & { body: ReturnType<typeof bodyOf>; cos: number; sin: number };
export function crosses(a: Pt, b: Pt, s: CylinderCollider) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const u = Math.max(0, Math.min(1, ((s.x - a.x) * dx + (s.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(s.x - a.x - u * dx, s.z - a.z - u * dz) <= s.radius + 0.5;
}

/** One spatial entry per building, shared by live cables and placement previews. */
export class CableSites {
  constructor(private readonly existing?: CableSites) {}
  private index = new Colliders();
  private sites = new Map<number, Site>();
  readonly changed: Site[] = [];
  add(m: { id: number; x: number; z: number; rot: number }, y: number, body: Site["body"]) {
    const site = {
      x: m.x,
      z: m.z,
      cos: Math.cos(m.rot),
      sin: Math.sin(m.rot),
      body,
      radius: body.radius,
      bottom: y,
      top: y,
    };
    this.sites.set(m.id, site);
    this.index.add(site, String(m.id));
    this.changed.push(site);
  }
  remove(id: number) {
    const site = this.sites.get(id);
    if (site) this.changed.push(site);
    this.index.removeOwner(String(id));
    this.sites.delete(id);
  }
  along(a: Pt, b: Pt, ground: Heightfield): Heightfield {
    ground = this.existing?.along(a, b, ground) ?? ground;
    const near = new Set<Site>();
    this.index.query((a.x + b.x) / 2, (a.z + b.z) / 2, Math.hypot(b.x - a.x, b.z - a.z) / 2 + 0.5, near);
    const sites = [...near].filter((s) => s.bottom <= Math.max(a.y, b.y) + 0.1 && crosses(a, b, s));
    if (!sites.length) return ground;
    return {
      height(x, z) {
        let h = ground.height(x, z);
        for (const s of sites) {
          const dx = x - s.x,
            dz = z - s.z;
          if (dx * dx + dz * dz > s.radius * s.radius) continue;
          const roof = s.bottom + s.body.height(dx * s.cos - dz * s.sin, dx * s.sin + dz * s.cos);
          // Keep the last few centimetres of the connection on the insulator.
          if (
            (roof <= a.y + 0.08 && Math.hypot(a.x - x, a.z - z) < 0.42) ||
            (roof <= b.y + 0.08 && Math.hypot(b.x - x, b.z - z) < 0.42)
          )
            continue;
          h = Math.max(h, roof + 0.06);
        }
        return h;
      },
    };
  }
}
