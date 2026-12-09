import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { ResourceNodeType } from "../../../shared/data/resources";
import { mulberry32 } from "../../../shared/util/math";

/**
 * Crystal cluster with per-vertex root + depletion attributes: tall hexagonal
 * points (ferrite), short square chunks with blunt tops (coal) or squat
 * five-sided malachite prisms with low pyramid tips, many and close (copper),
 * long, thin three-sided metal blades with needle tips (titanium) or stubby hexagonal prisms (uranium).
 */
export function createCrystalCluster(seed: number, kind: ResourceNodeType = "ferrite"): THREE.BufferGeometry {
  const blocky = kind === "coal";
  const squat = kind === "copper";
  const blade = kind === "titanium";
  const stub = kind === "uranium";
  const rand = mulberry32(seed);
  const parts: THREE.BufferGeometry[] = [];
  const count = (squat ? 10 : 7) + Math.floor(rand() * 5);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < count; i++) {
    const r = blocky
      ? 0.11 + rand() * 0.12
      : squat
        ? 0.08 + rand() * 0.07
        : blade
          ? 0.05 + rand() * 0.06
          : stub
            ? 0.09 + rand() * 0.08
            : 0.07 + rand() * 0.1;
    const len = blocky
      ? 0.22 + rand() * 0.4
      : squat
        ? 0.2 + rand() * 0.42
        : blade
          ? 0.6 + rand() * 0.9
          : stub
            ? 0.3 + rand() * 0.45
            : 0.45 + rand() * 0.75;
    const tip = r * (blocky ? 0.3 + rand() * 0.3 : squat ? 0.7 + rand() * 0.4 : blade ? 3 + rand() * 2 : 1.6 + rand());
    const sides = blocky ? 4 : squat ? 5 : blade ? 3 : 6;
    const body = new THREE.CylinderGeometry(r, r * 1.1, len, sides, 1, false);
    body.translate(0, len / 2, 0);
    const cone = new THREE.CylinderGeometry(blocky ? r * 0.55 : 0, r, tip, sides, 1, false);
    cone.translate(0, len + tip / 2, 0);
    const g = mergeGeometries([body.toNonIndexed(), cone.toNonIndexed()])!;
    // Per-vertex tip factor before transforming.
    const p = g.getAttribute("position");
    const crystal = new Float32Array(p.count * 2);
    const threshold = (i + 0.5) / count; // crystals vanish one-by-one as the node depletes
    for (let k = 0; k < p.count; k++) {
      crystal[k * 2] = p.getY(k) / (len + tip);
      crystal[k * 2 + 1] = threshold;
    }
    g.setAttribute("aCrystal", new THREE.BufferAttribute(crystal, 2));
    // Orientation: mostly upward fan, rooted inside the rock.
    const dir = new THREE.Vector3(rand() - 0.5, 0.6 + rand() * 0.8, rand() - 0.5).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(up, rand() * Math.PI));
    const root = new THREE.Vector3((rand() - 0.5) * 0.9, 0.15 + rand() * 0.35, (rand() - 0.5) * 0.9);
    g.applyMatrix4(new THREE.Matrix4().compose(root, q, new THREE.Vector3(1, 1, 1)));
    const roots = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) roots.set([root.x, root.y, root.z], k * 3);
    g.setAttribute("aRoot", new THREE.BufferAttribute(roots, 3));
    parts.push(g);
  }
  const merged = mergeGeometries(parts)!;
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  return merged;
}
