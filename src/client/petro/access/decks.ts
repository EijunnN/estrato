import type { MachineState } from "../../../shared/net/protocol";
import { isBigTank } from "../../../shared/petro/types";
import type { CylinderCollider } from "../../world/physics/Colliders";

// Match petro_tanks.py, petro_wells.py and petro_plants.py in local coordinates.
// Stair treads provide continuous support without blocking the space below them.
const spirals = {
  tank2: [2.85, 0.42, 4.5, 7, 0.8, 3.55],
  tank3: [6, 0.3, 4.9, 11.4, 0.85, 6.75],
  tank4: [9.3, 0.27, 2.71, 8, 0.9, 11.9],
} as const;
const columns = [
  [-0.9, -1.5, 1.2, 22.4, 2.6, [7.5, 14, 20.2]],
  [1.9, 0.9, 0.86, 16, 0.6, [6, 13.4]],
  [-2.3, 2, 0.66, 11.2, -1.2, [9]],
] as const;
export function decks(m: Pick<MachineState, "x" | "z" | "rot" | "type">, base: number) {
  const parts: CylinderCollider[] = [];
  const c = Math.cos(m.rot),
    s = Math.sin(m.rot);
  const at = (x: number, z: number) => ({ x: m.x + x * c + z * s, z: m.z + z * c - x * s });
  function drum(x: number, z: number, radius: number, low: number, high: number, walk = false) {
    parts.push({ ...at(x, z), bottom: base + low, top: base + high, radius, full: walk, tread: walk });
  }
  function box(x: number, z: number, hx: number, hz: number, low: number, high: number, turn = 0, rise?: number) {
    const a = m.rot + turn;
    const p: CylinderCollider = {
      ...at(x, z),
      box: { hx, hz, cos: Math.cos(a), sin: Math.sin(a) },
      radius: Math.hypot(hx, hz),
      bottom: base + low,
      top: base + high,
      full: true,
    };
    if (rise !== undefined) {
      p.tread = true;
      p.ramp = { low: base + rise, high: base + high, depth: 0.12 };
    }
    parts.push(p);
    return p;
  }
  if (isBigTank(m.type)) {
    const [r, start, arc, top, w, pad] = spirals[m.type];
    drum(0, 0, pad, -0.6, 0.3, true);
    drum(0, 0, r, 0, m.type === "tank4" ? 8 : m.type === "tank3" ? 12.3 : 7);
    const n = Math.round((top - 0.3) / 0.24),
      rm = r + w / 2 + 0.05;
    for (let i = 0; i < n; i++) {
      const a = start + (arc * (i + 0.5)) / n;
      const low = 0.3 + ((top - 0.3) * i) / n;
      box(
        Math.sin(a) * rm,
        Math.cos(a) * rm,
        w / 2 + 0.04,
        ((rm * arc) / n) * 0.54,
        low - 0.1,
        low + (top - 0.3) / n,
        a + Math.PI / 2,
        low,
      );
    }
    drum(0, 0, m.type === "tank2" ? r + 0.1 : r + w + 0.1, top - 0.1, top, true);
    if (m.type !== "tank2")
      parts[parts.length - 1]!.stairwell = { end: m.rot + start + arc, arc: (arc * 2.2) / (top - 0.3), inner: r };
    else
      box(
        Math.sin(start + arc + 0.08) * rm,
        Math.cos(start + arc + 0.08) * rm,
        0.5,
        0.32,
        top - 0.12,
        top,
        start + arc + 0.08,
      ).tread = true;
    if (m.type === "tank4") {
      // The three spheres sit above the drum. Walkways link their service caps.
      const bridge = (x: number, z: number) => {
        const d = Math.hypot(x, z - 3.8);
        box(x / 2, (z + 3.8) / 2, 0.57, d / 2, 16.04, 16.2, Math.atan2(x, z - 3.8)).tread = true;
      };
      for (const x of [-6, 0, 6]) {
        const z = x === 0 ? 3.8 : -1.68;
        drum(x, z, 2.1, 8, 10.1);
        drum(x, z, 3.28, 10.1, 14.6);
        drum(x, z, 2.36, 14.6, 15.94);
        drum(x, z, 1.413, 15.94, 16.2, true);
        if (x) bridge(x, z);
      }
      bridge(0, 8.071);
      parts.push({ ...at(0, 8.075), ladder: true, bottom: base + 8, top: base + 16.2, radius: 0.59 });
    }
  } else if (m.type === "distiller") {
    box(0, 0, 4.3, 4.3, -0.4, 0.26);
    for (const [x, z, r, h, a, levels] of columns) {
      drum(x, z, r, 0, h);
      for (const y of levels) drum(x, z, r + 0.96, y - 0.1, y, true);
      parts.push({
        ...at(x + Math.sin(a) * (r + 0.46), z + Math.cos(a) * (r + 0.46)),
        ladder: true,
        bottom: base + 0.26,
        top: base + levels[levels.length - 1]!,
        radius: 0.59,
      });
    }
  } else if (m.type === "oil_platform") {
    for (const x of [-6.3, 6.3]) for (const z of [-6.3, 6.3]) drum(x, z, 1.12, -12, 7.9);
    drum(0, 0, 1.5, -12, 2.2);
    box(0, 9.75, 5.6, 1.45, 0.45, 0.75).boarding = true;
    box(1.2, 8.5, 0.51, 6.2, 0.6, 8.4, Math.PI / 2, 0.75);
    box(7.5, 8.3, 0.44, 0.74, 8.05, 8.4).tread = true;
    box(0, 0, 7.8, 7.8, 7.9, 8.4);
    box(-4.4, -4.3, 2.8, 3.1, 8.4, 15);
    box(-0.6, 5.6, 1.2, 1.4, 8.4, 11);
  } else if (m.type === "oil_derrick") {
    box(0, 0, 3.1, 3.1, -0.4, 0.24);
    box(-3.3, 1, 0.46, 1.64, 0.15, 2.05, Math.PI, 0.24);
    box(0, 0, 2.85, 2.85, 1.87, 2.05);
    box(-3.3, -1.7, 0.5, 1.15, 1.86, 2.05).tread = true;
    drum(0, 0, 0.55, 2.05, 21);
  }
  return parts;
}
