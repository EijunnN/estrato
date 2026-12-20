import * as T from "three";
import { pointAt, type Vec3 } from "../../shared/rules/beltCurve";
import type { RailPath } from "../../shared/trains/railCurve";
import { container } from "./models";

let atlas: T.Group | undefined;
export function moduleCar(loco: boolean, engine: T.Group) {
  if (loco) {
    const g = new T.Group();
    for (const child of engine.children) if (child instanceof T.Mesh) g.add(child.clone());
    return g;
  }
  atlas ??= container();
  return atlas.clone();
}
/** Extend the tangent beyond the short platform for the last axles of a long consist. */
export function axle(path: RailPath, d: number, pos: Vec3, dir: Vec3) {
  pointAt(path, d, pos, dir);
  const extra = d - Math.min(path.length, Math.max(d, 0));
  pos.x += extra * dir.x;
  pos.y += extra * dir.y;
  pos.z += extra * dir.z;
}
