import type { Mesh } from "three";
import { Vector3 } from "three";
import { nearSpan } from "../../shared/cables/clearance";
import type { ZipCable } from "../../shared/cables/zipline";
import type { StructureState } from "../../shared/data/structures";
import type { Heightfield } from "../../shared/rules/beltCurve";
import { hangCable } from "../machines/cableGeometry";
import { type CableSites, crosses } from "./CableSites";

interface SpanView {
  mesh: Mesh | null;
  zip?: ZipCable;
  radius?: number;
  recessed?: boolean;
}

/** Keep the same mesh (selection) and zip object (active riders) on each rebuild. */
export function refreshSpans(
  cables: Iterable<SpanView>,
  changed: StructureState[],
  ground: Heightfield,
  floors: readonly StructureState[],
  sites?: CableSites,
) {
  const slabs = changed.filter((s) => s.type === "foundation" || s.type === "grav_foundation");
  const updates = sites?.changed.splice(0) ?? [];
  const rebuild = changed.length > 0;
  if (!rebuild && !updates.length) return;
  for (const { mesh, zip, radius, recessed } of cables) {
    if (
      !mesh ||
      !zip ||
      (!(recessed && rebuild) &&
        !slabs.some((s) => nearSpan(zip.pa, zip.pb, s)) &&
        !updates.some((s) => crosses(zip.pa, zip.pb, s)))
    )
      continue;
    const a = new Vector3().copy(zip.pa),
      b = new Vector3().copy(zip.pb);
    const next = hangCable(a, b, radius ?? 0.03, ground, floors, sites, recessed);
    zip.profile = next.profile;
    mesh.geometry.dispose();
    mesh.geometry = next.geometry;
  }
}
