import * as THREE from "three";
import { cablePoint } from "../../shared/cables/catenary";
import { cableProfile } from "../../shared/cables/clearance";
import type { StructureState } from "../../shared/data/structures";
import type { Heightfield } from "../../shared/rules/beltCurve";
import { conduit } from "../grid/conduit";
import type { CableSites } from "../wires/CableSites";

// Parameterise by horizontal fraction, so tube rings land exactly on the clearance samples.
class Span extends THREE.Curve<THREE.Vector3> {
  constructor(
    private a: THREE.Vector3,
    private b: THREE.Vector3,
    private profile?: Float64Array,
  ) {
    super();
  }
  override getPoint(k: number, out = new THREE.Vector3()) {
    return cablePoint(this.a, this.b, k, out, this.profile);
  }
  override getPointAt(k: number, out?: THREE.Vector3) {
    return this.getPoint(k, out);
  }
  override getTangentAt(k: number, out?: THREE.Vector3) {
    return this.getTangent(k, out);
  }
}
export function hangCable(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  ground: Heightfield,
  floors?: readonly StructureState[],
  sites?: CableSites,
  recessed = false,
) {
  const duct = recessed && floors ? conduit(a, b, floors, radius) : undefined;
  if (duct && "geometry" in duct) return duct;
  const profile = duct ?? cableProfile(a, b, sites?.along(a, b, ground) ?? ground, floors, radius);
  const steps = profile ? profile.length - 1 : Math.min(96, Math.max(32, Math.round((a.distanceTo(b) * 2) / 3)));
  const path = new Span(a.clone(), b.clone(), profile);
  return { geometry: new THREE.TubeGeometry(path, steps, radius, 6), profile };
}
