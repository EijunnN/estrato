import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { Simplex2 } from "../../../shared/util/noise";

/**
 * Procedural boulder: subdivided icosphere displaced by layered noise, with a
 * flattened base and baked cavity AO in vertex colors (crevices darker).
 */
export function createRockGeometry(seed: number, detail = 3, roughness = 1): THREE.BufferGeometry {
  let geo: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, detail);
  geo.deleteAttribute("normal");
  geo.deleteAttribute("uv");
  geo = mergeVertices(geo);
  const nA = new Simplex2(seed);
  const nB = new Simplex2(seed + 7);
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  const stretch = new THREE.Vector3(
    1 + nA.noise(seed, 1) * 0.25,
    0.75 + nA.noise(2, seed) * 0.15,
    1 + nA.noise(3, seed) * 0.25,
  );
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const u = Math.atan2(v.z, v.x);
    const w = Math.asin(THREE.MathUtils.clamp(v.y, -1, 1));
    const big = nA.fbm(u * 0.9 + 10, w * 1.2, 3) * 0.28;
    const facets = (1 - Math.abs(nB.noise(u * 2.6, w * 2.6 + v.x))) * 0.12;
    const small = nB.fbm(v.x * 3 + v.y * 2, v.z * 3 - v.y, 3) * 0.07;
    const d = 1 + (big + facets + small) * roughness;
    v.multiplyScalar(d).multiply(stretch);
    if (v.y < -0.15) v.y = -0.15 + (v.y + 0.15) * 0.25; // flatten base so it sits on ground
    pos.setXYZ(i, v.x, v.y, v.z);
    const ao = THREE.MathUtils.clamp(0.55 + (d - 1) * 2.2, 0.35, 1);
    colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = ao;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Shared stone material: world-space noise tint, strata, vertex AO. */
export function createStoneMaterial(tint = new THREE.Color("#8a8178")): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.85, metalness: 0, vertexColors: true });
  return mat;
}
