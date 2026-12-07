import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mulberry32 } from "../../../shared/util/math";

/**
 * Procedural pile of dry branches (stand-in until the Blender piles load): roughly
 * parallel sticks, a few crossing, some twigs. Carries a flat bark vertex color.
 */
export function createBranchGeometry(): THREE.BufferGeometry {
  const rand = mulberry32(4711);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.CylinderGeometry(0.02, 0.034, 0.75 + rand() * 0.6, 6, 1);
    g.deleteAttribute("uv");
    g.rotateZ(Math.PI / 2 + (rand() - 0.5) * 0.12);
    g.rotateY((rand() - 0.5) * (i > 3 ? 1.6 : 0.45));
    const y = 0.03 + (i > 3 ? 0.06 : 0) + rand() * 0.02;
    g.translate((rand() - 0.5) * 0.3, y, (i - 2.5) * 0.06 + (rand() - 0.5) * 0.05);
    parts.push(g);
    if (rand() < 0.7) {
      const t = new THREE.CylinderGeometry(0.008, 0.015, 0.3, 5, 1);
      t.deleteAttribute("uv");
      t.rotateZ(Math.PI / 2.6);
      t.rotateY(rand() * Math.PI * 2);
      t.translate((rand() - 0.5) * 0.4, 0.06 + i * 0.03, (rand() - 0.5) * 0.4);
      parts.push(t);
    }
  }
  const merged = mergeGeometries(parts);
  if (!merged) throw new Error("branch geometry merge failed");
  const bark = new THREE.Color("#7a5b3c");
  const count = merged.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) bark.toArray(colors, i * 3);
  merged.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return merged;
}

/** Additive glow drawn over the branch pile currently targeted for pickup. */
export function createBranchHighlight(geo: THREE.BufferGeometry): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.2, 1.2, 0.4),
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(1.12);
  mesh.visible = false;
  return mesh;
}
