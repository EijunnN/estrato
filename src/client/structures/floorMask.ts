import * as THREE from "three";
import { isWall, pieceHalf, type StructureState } from "../../shared/data/structures";

/**
 * Foundations and ramps near the camera for the grass shader: vec4(x, z, half size, top). Every piece is square to
 * the world axes (quarter turns), so a center and a half size describe it. Blades rooted under one are not drawn.
 */
export const MAX_FLOORS = 24;
export const floorUniform = {
  value: Array.from({ length: MAX_FLOORS }, () => new THREE.Vector4(1e6, 1e6, 0, -1e6)),
};

export const GLSL_FLOORS = /* glsl */ `
uniform vec4 uFloors[${MAX_FLOORS}];
/** 0 where the ground at p (height h) lies under a foundation or ramp, else 1. */
float floorClear(vec2 p, float h) {
  for (int i = 0; i < ${MAX_FLOORS}; i++) {
    vec4 f = uFloors[i];
    vec2 d = abs(p - f.xy);
    if (max(d.x, d.y) < f.z && h < f.w) return 0.0;
  }
  return 1.0;
}
`;

/** Fill the uniform with the floor pieces nearest (x, z). */
export function nearestFloors(pieces: Iterable<StructureState>, x: number, z: number) {
  const floors = [...pieces]
    .filter((s) => !isWall(s.type) && s.type !== "walkway")
    .map((s) => ({ s, d: Math.hypot(s.x - x, s.z - z) }))
    .sort((a, b) => a.d - b.d);
  for (const [i, v] of floorUniform.value.entries()) {
    const s = floors[i]?.s;
    if (s) v.set(s.x, s.z, pieceHalf(s.type)[0] + 0.15, s.type === "ramp" ? s.y + 2.1 : s.y + 0.1);
    else v.set(1e6, 1e6, 0, -1e6);
  }
}
