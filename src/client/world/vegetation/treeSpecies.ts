import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mulberry32 } from "../../../shared/util/math";
import { Species } from "../../../shared/world/vegetation";
import { blob, cone, tube } from "./treeShapes";

export { createBarkMaterial, createFoliageMaterial } from "./treeMaterials";

export interface TreeParts {
  trunk: THREE.BufferGeometry | null;
  foliage: THREE.BufferGeometry;
}

const BROADLEAF = new THREE.Color("#5f8f3a");
const SPIRE = new THREE.Color("#2f6b55");
const BUSH = new THREE.Color("#6a9a3c");

function broadleaf(lod: 0 | 1): TreeParts {
  const rand = mulberry32(911);
  const radial = lod === 0 ? 8 : 5;
  const top = new THREE.Vector3(0.25, 4.6, -0.1);
  const trunks = [
    tube(
      [new THREE.Vector3(0, -0.4, 0), new THREE.Vector3(0.05, 1.6, 0.05), new THREE.Vector3(0.2, 3.2, -0.05), top],
      0.34,
      0.11,
      radial,
    ),
  ];
  const canopy = new THREE.Vector3(0.2, 5.0, 0);
  const blobs: THREE.BufferGeometry[] = [];
  const limbs = lod === 0 ? 4 : 0;
  const ends: THREE.Vector3[] = [top.clone().add(new THREE.Vector3(0, 0.6, 0))];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rand() * 0.8;
    const startY = 2.5 + rand() * 1.0;
    const len = 1.6 + rand() * 0.8;
    const s = new THREE.Vector3(0.1, startY, 0);
    const e = new THREE.Vector3(Math.cos(a) * len, startY + 1.1 + rand() * 0.6, Math.sin(a) * len);
    ends.push(e);
    if (i < limbs)
      trunks.push(
        tube(
          [
            s,
            s
              .clone()
              .lerp(e, 0.5)
              .add(new THREE.Vector3(0, 0.25, 0)),
            e,
          ],
          0.12,
          0.04,
          5,
        ),
      );
  }
  const detail = lod === 0 ? 2 : 1;
  for (const [i, e] of ends.entries()) {
    const center = e.clone().add(new THREE.Vector3(0, 0.5, 0));
    blobs.push(blob(center, 1.35 + rand() * 0.5, detail, 100 + i, canopy, BROADLEAF));
  }
  if (lod === 0) blobs.push(blob(canopy.clone().add(new THREE.Vector3(0, 0.3, 0)), 1.7, detail, 77, canopy, BROADLEAF));
  return { trunk: mergeGeometries(trunks)!, foliage: mergeGeometries(blobs)! };
}

function spire(lod: 0 | 1): TreeParts {
  const radial = lod === 0 ? 7 : 5;
  const trunk = tube(
    [new THREE.Vector3(0, -0.4, 0), new THREE.Vector3(0, 3.5, 0.05), new THREE.Vector3(-0.05, 8.2, 0)],
    0.28,
    0.05,
    radial,
  );
  const tiers = lod === 0 ? 6 : 3;
  const cones: THREE.BufferGeometry[] = [];
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const r = 2.0 * (1 - t) + 0.45;
    const h = 2.6 - t * 0.9;
    cones.push(cone(2.2 + t * 5.6 + h / 2, r, h, lod === 0 ? 9 : 6, i * 0.7, SPIRE, 0.75 + 0.35 * t));
  }
  return { trunk, foliage: mergeGeometries(cones)! };
}

function bush(lod: 0 | 1): TreeParts {
  const rand = mulberry32(313);
  const c = new THREE.Vector3(0, 0.5, 0);
  const blobs: THREE.BufferGeometry[] = [];
  const count = lod === 0 ? 3 : 1;
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const p = new THREE.Vector3(
      Math.cos(a) * 0.35 * (i ? 1 : 0),
      0.45 + rand() * 0.2,
      Math.sin(a) * 0.35 * (i ? 1 : 0),
    );
    blobs.push(blob(p, lod === 0 ? 0.6 + rand() * 0.25 : 0.85, lod === 0 ? 1 : 0, 500 + i, c, BUSH));
  }
  return { trunk: null, foliage: mergeGeometries(blobs)! };
}

export function createTreeParts(species: Species, lod: 0 | 1): TreeParts {
  switch (species) {
    case Species.Broadleaf:
      return broadleaf(lod);
    case Species.Spire:
      return spire(lod);
    default:
      return bush(lod);
  }
}
