import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RESOURCE_NODES } from "../../shared/items";
import { damp, mulberry32 } from "../../shared/math";
import { Simplex2 } from "../../shared/noise";
import { depositRadius, type ResourceNodeSpawn } from "../../shared/worldgen";
import type { Colliders } from "./Colliders";
import { createCrystalDepthMaterial, createCrystalMaterial, createRockMaterial, type RockUniforms } from "./materials";

export interface NodeHit {
  node: ResourceNodeView;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  distance: number;
}

/** Hexagonal crystal cluster with per-vertex root + depletion attributes. */
function createCrystalCluster(seed: number): THREE.BufferGeometry {
  const rand = mulberry32(seed);
  const parts: THREE.BufferGeometry[] = [];
  const count = 7 + Math.floor(rand() * 5);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < count; i++) {
    const r = 0.07 + rand() * 0.1;
    const len = 0.45 + rand() * 0.75;
    const tip = r * (1.6 + rand());
    const body = new THREE.CylinderGeometry(r, r * 1.1, len, 6, 1, false);
    body.translate(0, len / 2, 0);
    const cone = new THREE.CylinderGeometry(0, r, tip, 6, 1, false);
    cone.translate(0, len + tip / 2, 0);
    let g = mergeGeometries([body.toNonIndexed(), cone.toNonIndexed()])!;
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

/** Deposit footprint radius at scale 1 (meters). */
const R = RESOURCE_NODES.ferrite.radius;

/**
 * Wide, low ore crust that sits flush with the (leveled) ground. Radial mesh with
 * an irregular outline, low bumpy plates, a flatter center (where an extractor
 * will be placed later) and an edge that dips below the terrain to blend in.
 */
function createDepositGeometry(seed: number): THREE.BufferGeometry {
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
      const c = Math.cos(a), sn = Math.sin(a);
      const edgeR = R * (1 + 0.17 * n.noise(c * 1.3 + 5, sn * 1.3) + 0.06 * n.noise(c * 4, sn * 4 - 3));
      const r = t * edgeR;
      const x = c * r, z = sn * r;
      const h = heightAt(x, z, t);
      pos.push(x, h, z);
      const ao = THREE.MathUtils.clamp(0.55 + h * 3.2, 0.45, 1);
      col.push(ao, ao, ao);
    }
  }
  for (let j = 0; j < segs; j++) idx.push(0, 1 + ((j + 1) % segs), 1 + j);
  for (let i = 1; i < rings; i++) {
    const a0 = 1 + (i - 1) * segs, a1 = 1 + i * segs;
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

/** Crystal clusters arranged on the outer ring of the crust (center stays clear). */
function createDepositCrystals(seed: number, crust: THREE.BufferGeometry): THREE.BufferGeometry {
  const rand = mulberry32(seed);
  const count = 5 + Math.floor(rand() * 3);
  const parts: THREE.BufferGeometry[] = [];
  const crustPos = crust.getAttribute("position");
  const m = new THREE.Matrix4();
  const tmp = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const g = createCrystalCluster(seed * 31 + i * 977).clone();
    const a = (i / count) * Math.PI * 2 + rand() * 0.6;
    const r = R * (0.55 + rand() * 0.28);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    // Height of the crust under the cluster (nearest vertex is plenty).
    let best = 0, bd = Infinity;
    for (let k = 0; k < crustPos.count; k++) {
      const d = (crustPos.getX(k) - x) ** 2 + (crustPos.getZ(k) - z) ** 2;
      if (d < bd) { bd = d; best = crustPos.getY(k); }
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

export class ResourceNodeView {
  readonly group = new THREE.Group();
  readonly uniforms: RockUniforms = {
    uFlash: { value: 0 },
    uHighlight: { value: 0 },
    uFill: { value: 1 },
    uTime: { value: 0 },
  };
  readonly capacity: number;
  readonly radius: number;
  amount: number;
  private shake = 0;
  private highlightTarget = 0;
  private readonly crystals: THREE.Mesh;
  readonly pickMeshes: THREE.Mesh[] = [];

  constructor(readonly spawn: ResourceNodeSpawn, crustGeo: THREE.BufferGeometry, crystalGeo: THREE.BufferGeometry) {
    const def = RESOURCE_NODES[spawn.type];
    this.capacity = def.capacity;
    this.amount = def.capacity;
    this.radius = depositRadius(spawn);

    const crust = new THREE.Mesh(crustGeo, createRockMaterial({ base: new THREE.Color("#4d3c33"), veins: 1.4 }, this.uniforms));
    crust.receiveShadow = true;
    crust.castShadow = false;
    this.crystals = new THREE.Mesh(crystalGeo, createCrystalMaterial(this.uniforms));
    this.crystals.customDepthMaterial = createCrystalDepthMaterial(this.uniforms);
    this.crystals.castShadow = true;
    this.crystals.receiveShadow = true;
    this.group.add(crust, this.crystals);
    this.pickMeshes.push(crust, this.crystals);
    for (const m of this.pickMeshes) m.userData.node = this;

    this.group.position.set(spawn.x, spawn.y, spawn.z);
    this.group.rotation.y = spawn.rotY;
    this.group.scale.set(spawn.scale, 1, spawn.scale);
  }

  get id() {
    return this.spawn.id;
  }

  get fill() {
    return this.amount / this.capacity;
  }

  /** Visual center for effects. */
  center(out: THREE.Vector3) {
    return out.set(this.spawn.x, this.spawn.y + 0.25, this.spawn.z);
  }

  dispose() {
    for (const m of this.pickMeshes) (m.material as THREE.Material).dispose();
    this.crystals.customDepthMaterial?.dispose();
  }

  setHighlighted(on: boolean) {
    this.highlightTarget = on ? 1 : 0;
  }

  onHit(ok: boolean) {
    this.uniforms.uFlash.value = ok ? 1 : 0.4;
    this.shake = ok ? 1 : 0.5;
  }

  update(dt: number, time: number) {
    const u = this.uniforms;
    u.uTime.value = time;
    u.uFill.value = damp(u.uFill.value, this.fill, 6, dt);
    u.uFlash.value = damp(u.uFlash.value, 0, 7, dt);
    u.uHighlight.value = damp(u.uHighlight.value, this.highlightTarget, 12, dt);
    if (this.shake > 0.001) {
      this.shake = damp(this.shake, 0, 9, dt);
      const s = this.shake * 0.03;
      this.crystals.position.set(Math.sin(time * 71) * s, 0, Math.cos(time * 63) * s);
    }
  }
}

/** Streamed resource deposits: rendering, walkable platforms and ray picking. */
export class ResourceNodes {
  readonly group = new THREE.Group();
  readonly views = new Map<number, ResourceNodeView>();
  private readonly raycaster = new THREE.Raycaster();
  private readonly tmp = new THREE.Vector3();
  private readonly hits: THREE.Intersection[] = [];
  private readonly crusts: THREE.BufferGeometry[];
  private readonly crystals: THREE.BufferGeometry[];
  /** Server-reported amounts for deposits that aren't full (sparse). */
  readonly amounts = new Map<number, number>();

  constructor(private readonly colliders: Colliders) {
    // A handful of shape variants shared across deposits (keeps memory & build time low).
    const variants = 4;
    this.crusts = Array.from({ length: variants }, (_, i) => createDepositGeometry(9001 + i * 31));
    this.crystals = this.crusts.map((c, i) => createDepositCrystals(4242 + i * 17, c));
  }

  /** Make the set of live views match `spawns` (deposits near the player). */
  sync(spawns: ResourceNodeSpawn[]) {
    const keep = new Set<number>();
    for (const s of spawns) {
      keep.add(s.id);
      if (this.views.has(s.id)) continue;
      const v = s.variant % this.crusts.length;
      const view = new ResourceNodeView(s, this.crusts[v]!, this.crystals[v]!);
      view.amount = this.amounts.get(s.id) ?? view.capacity;
      view.uniforms.uFill.value = view.fill;
      this.views.set(s.id, view);
      this.group.add(view.group);
      // Walkable: a low platform the controller steps onto.
      this.colliders.add({ x: s.x, z: s.z, radius: view.radius * 0.9, bottom: s.y - 2, top: s.y + 0.1 }, `dep:${s.id}`);
    }
    for (const [id, view] of this.views) {
      if (keep.has(id)) continue;
      this.group.remove(view.group);
      view.dispose();
      this.colliders.removeOwner(`dep:${id}`);
      this.views.delete(id);
    }
  }

  setAmount(id: number, amount: number) {
    this.amounts.set(id, amount);
    const v = this.views.get(id);
    if (v) {
      v.amount = amount;
      if (amount >= v.capacity) this.amounts.delete(id);
    }
  }

  /** Nearest deposits to a point, as vec4(x, z, radius, y) for shaders. */
  nearest(x: number, z: number, out: THREE.Vector4[]) {
    const list = [...this.views.values()]
      .map((v) => ({ v, d: Math.hypot(v.spawn.x - x, v.spawn.z - z) }))
      .sort((a, b) => a.d - b.d);
    for (let i = 0; i < out.length; i++) {
      const e = list[i];
      if (e) out[i]!.set(e.v.spawn.x, e.v.spawn.z, e.v.radius, e.v.spawn.y);
      else out[i]!.set(1e6, 1e6, 0, 0);
    }
  }

  /** Ray pick against deposits within maxDist. */
  pick(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): NodeHit | null {
    this.raycaster.set(origin, dir);
    this.raycaster.far = maxDist;
    let best: NodeHit | null = null;
    for (const v of this.views.values()) {
      if (v.center(this.tmp).distanceTo(origin) > maxDist + v.radius + 1) continue;
      this.hits.length = 0;
      this.raycaster.intersectObjects(v.pickMeshes, false, this.hits);
      const h = this.hits[0];
      if (h && (!best || h.distance < best.distance)) {
        best = {
          node: v,
          point: h.point.clone(),
          normal: h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : dir.clone().negate(),
          distance: h.distance,
        };
      }
    }
    return best;
  }

  update(dt: number, time: number, camPos: THREE.Vector3) {
    for (const v of this.views.values()) {
      if (v.group.position.distanceToSquared(camPos) < 150 * 150) v.update(dt, time);
    }
  }
}
