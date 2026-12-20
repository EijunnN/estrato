import * as T from "three";
import { isDeck, isWall, pieceTop, type StructureState, toLocal } from "../../shared/data/structures";

// Socket ports sit 31 cm above their deck, 50 cm off the wall centreline at edge snaps.
export function conduit(a: T.Vector3, b: T.Vector3, floors: readonly StructureState[], radius: number) {
  const dy = b.y - a.y,
    dx = b.x - a.x,
    dz = b.z - a.z;
  const distance = a.distanceTo(b);
  if (distance < 0.45) return;
  const n = Math.max(8, Math.ceil(distance / 0.2));
  const wall = floors.find((s) => {
    if (!isWall(s.type)) return false;
    const [x, z] = toLocal(s, a.x, a.z);
    return (
      Math.abs(x) <= 4 &&
      Math.abs(Math.abs(z) - 0.5) < 0.01 &&
      Math.abs(s.y - Math.min(a.y, b.y) + 0.31) < 0.02 &&
      Math.abs(toLocal(s, b.x, b.z)[1] - z) < 0.01
    );
  });
  const profile = new Float64Array(n + 1);
  if (wall) {
    const side = Math.sign(toLocal(wall, a.x, a.z)[1]);
    const nx = Math.sin(wall.rot) * side,
      nz = Math.cos(wall.rot) * side;
    const panels = floors.filter((s) => isWall(s.type) && Math.abs(Math.sin(s.rot - wall.rot)) < 0.01);
    let continuous = true;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        x = a.x + dx * t,
        z = a.z + dz * t,
        y = a.y + dy * t;
      profile[i] = y;
      if (
        !panels.some((s) => {
          const [u, v] = toLocal(s, x, z);
          return Math.abs(u) <= 4.01 && Math.abs(Math.abs(v) - 0.5) < 0.01 && y >= s.y - 0.01 && y <= s.y + 4.32;
        })
      ) {
        continuous = false;
        break;
      }
    }
    if (continuous) {
      const inset = new T.Vector3(nx, 0, nz).multiplyScalar(0.287);
      const curve = new T.CurvePath<T.Vector3>();
      const p = a.clone().sub(inset),
        q = b.clone().sub(inset);
      for (const [u, v] of [
        [a, p],
        [p, q],
        [q, b],
      ] as const)
        curve.add(new T.LineCurve3(u.clone(), v.clone()));
      return { geometry: new T.TubeGeometry(curve, n + 6, radius * 1.35, 8), profile };
    }
  }
  if (Math.abs(dy) > 0.02) return;
  const y = a.y - 0.31;
  const decks = floors.filter((s) => isDeck(s.type) && Math.abs(s.y - y) < 0.02);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (!decks.some((d) => pieceTop(d, a.x + dx * t, a.z + dz * t, 0.001) !== null)) return;
    profile[i] = i === 0 || i === n ? a.y : y + 0.008;
  }
  return profile;
}
