import type { Mesh } from "three";
import { Vector3 } from "three";
import { nearSpan } from "../../shared/cables/clearance";
import type { ZipCable } from "../../shared/cables/zipline";
import type { StructureState } from "../../shared/data/structures";
import type { Heightfield } from "../../shared/rules/beltCurve";
import { hangCable } from "../machines/cableGeometry";

interface SpanView {
  mesh: Mesh | null;
  zip?: ZipCable;
  radius?: number;
}

/** Keep the same mesh (selection) and zip object (active riders) on each rebuild. */
export function refreshSpans(
  cables: Iterable<SpanView>,
  changed: StructureState[],
  ground: Heightfield,
  floors: readonly StructureState[],
) {
  const slabs = changed.filter((s) => s.type === "foundation" || s.type === "grav_foundation");
  if (!slabs.length) return;
  for (const { mesh, zip, radius } of cables) {
    if (!mesh || !zip || !slabs.some((s) => nearSpan(zip.pa, zip.pb, s))) continue;
    const a = new Vector3().copy(zip.pa),
      b = new Vector3().copy(zip.pb);
    const next = hangCable(a, b, radius ?? 0.03, ground, floors);
    zip.profile = next.profile;
    mesh.geometry.dispose();
    mesh.geometry = next.geometry;
  }
}
