import { STRUCTURE, type StructureState } from "../data/structures";
import type { Heightfield } from "../rules/beltCurve";
import { cableSag, type Pt } from "./catenary";

export function nearSpan(a: Pt, b: Pt, s: StructureState) {
  if (s.type !== "foundation" && s.type !== "grav_foundation") return false;
  const r = STRUCTURE.GRID / 2 + 0.5;
  return (
    s.x >= Math.min(a.x, b.x) - r &&
    s.x <= Math.max(a.x, b.x) + r &&
    s.z >= Math.min(a.z, b.z) - r &&
    s.z <= Math.max(a.z, b.z) + r
  );
}

// A hanging span is a parabola. Subtract its curvature to get straight lines,
// then find the upper hull of the supports. Each contact splits the free span
// into two shorter arcs. A run along a flat slab rests on it between contacts.
function drape(support: Float64Array, drop: Float64Array) {
  const y = support.slice();
  const hull = [0];
  for (let i = 1; i < y.length; i++) {
    y[i] = y[i]! + drop[i]!;
    while (hull.length > 1) {
      const j = hull[hull.length - 1]!,
        h = hull[hull.length - 2]!;
      if ((y[j]! - y[h]!) * (i - j) > (y[i]! - y[j]!) * (j - h)) break;
      hull.pop();
    }
    hull.push(i);
  }
  for (let j = 1; j < hull.length; j++) {
    const l = hull[j - 1]!,
      r = hull[j]!;
    for (let i = l + 1; i < r; i++) y[i] = y[l]! + ((y[r]! - y[l]!) * (i - l)) / (r - l);
  }
  for (let i = 1; i < y.length; i++) y[i] = y[i]! - drop[i]!;
  return y;
}

function interval(a: Pt, b: Pt, s: StructureState, n: number, radius: number) {
  let start = 0,
    end = 1;
  for (const key of ["x", "z"] as const) {
    const delta = b[key] - a[key];
    const half = STRUCTURE.GRID / 2 + radius;
    if (!delta) {
      if (Math.abs(a[key] - s[key]) > half) return;
      continue;
    }
    const mid = (s[key] - a[key]) / delta;
    start = Math.max(start, mid - half / Math.abs(delta));
    end = Math.min(end, mid + half / Math.abs(delta));
  }
  if (start > end) return;
  return { start: Math.max(1, Math.floor(start * n)), end: Math.min(n - 1, Math.ceil(end * n)) };
}

/** Only computed when building, moving a preview, or changing the supporting slabs.
 * Free spans keep the cheap analytic curve. Both sockets remain fixed. */
export function cableProfile(a: Pt, b: Pt, ground: Heightfield, floors: readonly StructureState[] = [], radius = 0.03) {
  const n = Math.max(16, Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / 0.18));
  const sag = cableSag(a, b);
  const support = new Float64Array(n + 1),
    drop = new Float64Array(n + 1);
  support[0] = a.y;
  support[n] = b.y;
  const clearance = radius + 0.008;
  let contact = false;
  for (let i = 1; i < n; i++) {
    const k = i / n;
    drop[i] = 4 * sag * k * (1 - k);
    const h = ground.height(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k) + clearance;
    support[i] = h;
    if (h + drop[i]! > a.y + (b.y - a.y) * k) contact = true;
  }
  let profile = contact ? drape(support, drop) : undefined;
  const slabs = floors.filter((s) => nearSpan(a, b, s)).sort((l, r) => l.y - r.y);
  for (let j = 0; j < slabs.length; ) {
    const top = slabs[j]!.y;
    let raised = false;
    // Decide a whole storey at once, independently of construction or save order.
    const ranges = [];
    while (j < slabs.length && slabs[j]!.y === top) {
      const hit = interval(a, b, slabs[j++]!, n, radius);
      if (hit) ranges.push(hit);
    }
    // A continuous deck has no gap for the wire to change sides at a seam.
    ranges.sort((l, r) => l.start - r.start);
    for (let i = 0; i < ranges.length; ) {
      const span = ranges[i++]!;
      while (i < ranges.length && ranges[i]!.start <= span.end) span.end = Math.max(span.end, ranges[i++]!.end);
      let min = Infinity,
        max = -Infinity;
      for (let i = span.start; i <= span.end; i++) {
        const h = profile?.[i] ?? a.y + (b.y - a.y) * (i / n) - drop[i]!;
        min = Math.min(min, h);
        max = Math.max(max, h);
      }
      if (max < top - STRUCTURE.SLAB - clearance || min >= top + clearance) continue;
      for (let i = span.start; i <= span.end; i++) support[i] = Math.max(support[i]!, top + clearance);
      raised = true;
    }
    if (raised) profile = drape(support, drop);
  }
  return profile;
}
