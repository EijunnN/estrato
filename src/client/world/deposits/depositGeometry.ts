import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RESOURCE_NODES, type ResourceNodeType } from "../../../shared/data/resources";
import { mulberry32 } from "../../../shared/util/math";
import { Simplex2 } from "../../../shared/util/noise";
import { createCrystalCluster } from "./crystalCluster";

/** Deposit footprint radius at scale 1 (meters). */
const R = RESOURCE_NODES.ferrite.radius;

/**
 * Wide, low ore crust that sits flush with the (leveled) ground. Radial mesh with
 * an irregular outline, low bumpy plates, a flatter center (where an extractor
 * will be placed later) and an edge that dips below the terrain to blend in.
 */
export function createDepositGeometry(seed: number): THREE.BufferGeometry {
  const n = new Simplex2(seed);
  const rings = 18;
  const segs = 72;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const heightAt = (x: number, z: number, t: number) => {
    const plates = (n.fbm(x * 0.8, z * 0.8, 3) * 0.5 + 0.5) * 0.16 + n.ridged(x * 0.5 + 9, z * 0.5, 3) * 0.08;
    const centerFlat = 0.35 + 0.65 * smooth(0.18, 0.5, t);
    const edge = smooth(0.8, 1.0, t);
    return (0.06 + plates * centerFlat) * (1 - edge) + -0.14 * edge;
  };
  pos.push(0, heightAt(0, 0, 0), 0);
  col.push(1, 1, 1);
  for (let i = 1; i <= rings; i++) {
    const t = i / rings;
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const c = Math.cos(a),
        sn = Math.sin(a);
      const edgeR = R * (1 + 0.17 * n.noise(c * 1.3 + 5, sn * 1.3) + 0.06 * n.noise(c * 4, sn * 4 - 3));
      const r = t * edgeR;
      const x = c * r,
        z = sn * r;
      const h = heightAt(x, z, t);
      pos.push(x, h, z);
      const ao = THREE.MathUtils.clamp(0.55 + h * 3.2, 0.45, 1);
      col.push(ao, ao, ao);
    }
  }
  for (let j = 0; j < segs; j++) idx.push(0, 1 + ((j + 1) % segs), 1 + j);
  for (let i = 1; i < rings; i++) {
    const a0 = 1 + (i - 1) * segs,
      a1 = 1 + i * segs;
    for (let j = 0; j < segs; j++) {
      const j1 = (j + 1) % segs;
      idx.push(a0 + j, a0 + j1, a1 + j, a0 + j1, a1 + j1, a1 + j);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Crystal clusters of `kind` arranged on the outer ring of the crust (center stays clear). */
export function createDepositCrystals(
  seed: number,
  crust: THREE.BufferGeometry,
  kind: ResourceNodeType = "ferrite",
): THREE.BufferGeometry {
  const rand = mulberry32(seed);
  const count = 5 + Math.floor(rand() * 3);
  const parts: THREE.BufferGeometry[] = [];
  const crustPos = crust.getAttribute("position");
  const m = new THREE.Matrix4();
  const tmp = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const g = createCrystalCluster(seed * 31 + i * 977, kind).clone();
    const a = (i / count) * Math.PI * 2 + rand() * 0.6;
    const r = R * (0.55 + rand() * 0.28);
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    // Height of the crust under the cluster (nearest vertex is plenty).
    let best = 0,
      bd = Infinity;
    for (let k = 0; k < crustPos.count; k++) {
      const d = (crustPos.getX(k) - x) ** 2 + (crustPos.getZ(k) - z) ** 2;
      if (d < bd) {
        bd = d;
        best = crustPos.getY(k);
      }
    }
    const s = 0.45 + rand() * 0.35;
    const outward = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), -0.35);
    m.compose(new THREE.Vector3(x, best - 0.08, z), outward, new THREE.Vector3(s, s, s));
    g.applyMatrix4(m);
    // aRoot is a position too: move it with the cluster so depletion shrinks toward the right root.
    const root = g.getAttribute("aRoot") as THREE.BufferAttribute;
    for (let k = 0; k < root.count; k++) {
      tmp.fromBufferAttribute(root, k).applyMatrix4(m);
      root.setXYZ(k, tmp.x, tmp.y, tmp.z);
    }
    // Spread depletion thresholds across all crystals of the deposit.
    const cr = g.getAttribute("aCrystal") as THREE.BufferAttribute;
    for (let k = 0; k < cr.count; k++) cr.setY(k, (cr.getY(k) + i) / count);
    parts.push(g);
  }
  const merged = mergeGeometries(parts)!;
  merged.computeBoundingSphere();
  return merged;
}

const smooth = (a: number, b: number, v: number) => {
  const t = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
