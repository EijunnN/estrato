import * as THREE from "three";
import { WORLD } from "../../shared/data/constants";
import { fieldLabel, fieldsNear, type OilField } from "../../shared/petro/fields";
import type { WorldGen } from "../../shared/world/worldgen";
import { disposeSprite, textSprite } from "../render/textSprite";
import { columnGeo, glow, ringGeo } from "../scanner/markers";

/** Fields are drawn within this distance (m); a scanner pulse marks those within its own range for a while. */
const SHOW = 380;
const SCAN = 320;
const LIFE = 10;
const OIL = "#ffb347";
const disc = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
const bubble = new THREE.SphereGeometry(0.11, 8, 6);

interface Shown {
  field: OilField;
  root: THREE.Group;
  bubbles: THREE.Mesh[];
  sheen: THREE.MeshStandardMaterial;
  mark?: { root: THREE.Group; column: THREE.MeshBasicMaterial; ring: THREE.Mesh; label: THREE.Sprite; dist: number };
}

/**
 * Oil fields as the ground shows them (shared/petro/fields.ts): a seep of dark crude with an oily sheen, smaller
 * puddles around it and slow bubbles of gas on land; a wide iridescent slick on the water over an offshore one. A
 * scanner pulse (V) lifts a column of light over each field in range, with its distance and richness.
 */
export class OilFields {
  readonly group = new THREE.Group();
  private readonly shown = new Map<number, Shown>();
  private readonly crude = new THREE.MeshStandardMaterial({ color: "#07060a", roughness: 0.06, metalness: 0.75 });
  private wait = 0;
  private time = 0;
  private lastAge = Number.POSITIVE_INFINITY;
  private beam = LIFE;

  constructor(
    private readonly world: WorldGen,
    private readonly scanner: { age: number },
  ) {}

  update(dt: number, at: { x: number; z: number }, surveyed: boolean) {
    this.time += dt;
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait = 1.5;
      const near = fieldsNear(this.world, at.x, at.z, SHOW);
      const keep = new Set(near.map((f) => f.id));
      for (const [id, s] of this.shown) if (!keep.has(id)) this.remove(id, s);
      for (const f of near) if (!this.shown.has(f.id)) this.add(f);
    }
    const pulsed = this.scanner.age < this.lastAge;
    this.lastAge = this.scanner.age;
    if (pulsed && surveyed) {
      this.beam = 0;
      for (const s of this.shown.values()) {
        const dist = Math.hypot(s.field.x - at.x, s.field.z - at.z);
        if (dist <= SCAN) this.mark(s, dist);
      }
    }
    this.beam += dt;
    const t = this.time;
    for (const s of this.shown.values()) {
      s.sheen.emissiveIntensity = 0.1 + 0.06 * Math.sin(t * 0.7 + s.field.id);
      s.sheen.emissive.setHSL((t * 0.03 + (s.field.id % 7) / 7) % 1, 0.7, 0.5);
      s.bubbles.forEach((b, i) => {
        const k = (t * (0.35 + 0.07 * i) + i * 0.37) % 1;
        b.position.y = 0.02 + 0.16 * k;
        b.scale.setScalar(k < 0.9 ? 0.4 + k : (1 - k) * 12);
      });
      if (!s.mark) continue;
      const age = this.beam - s.mark.dist / 220;
      const fade = age < 0 ? 0 : Math.min(1, age * 5) * Math.min(1, (LIFE - this.beam) / 1.5);
      s.mark.column.opacity = 0.5 * fade;
      (s.mark.ring.material as THREE.MeshBasicMaterial).opacity = fade * (1 - ((Math.max(age, 0) * 0.8) % 1));
      s.mark.ring.scale.setScalar((1 + ((Math.max(age, 0) * 0.8) % 1) * 0.6) * (s.field.sea ? 11 : 5));
      s.mark.label.material.opacity = fade;
      if (this.beam > LIFE) this.unmark(s);
    }
  }

  private add(f: OilField) {
    const root = new THREE.Group();
    const y = f.sea ? WORLD.SEA_LEVEL + 0.04 : this.world.height(f.x, f.z) + 0.05;
    root.position.set(f.x, y, f.z);
    const sheen = new THREE.MeshStandardMaterial({
      ...{ color: "#0a0a12", roughness: 0.05, metalness: 0.9, emissive: "#3a2a6a", emissiveIntensity: 0.12 },
      ...{ transparent: f.sea, opacity: f.sea ? 0.55 : 1, polygonOffset: true, polygonOffsetFactor: -2 },
    });
    const pool = (x: number, z: number, r: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(disc, mat);
      const h = f.sea ? 0 : this.world.height(f.x + x, f.z + z) + 0.05 - y;
      m.position.set(x, h, z);
      m.scale.set(r, 1, r * (0.75 + 0.25 * Math.sin(x * 3 + z)));
      m.rotation.y = x + z;
      m.receiveShadow = true;
      root.add(m);
    };
    pool(0, 0, f.sea ? 9 : 2.6, sheen);
    const bubbles: THREE.Mesh[] = [];
    for (let i = 0; i < (f.sea ? 5 : 7); i++) {
      const a = i * 2.4 + (f.id % 10);
      const r = (f.sea ? 12 : 3.4) + (i % 3) * (f.sea ? 3 : 0.9);
      pool(Math.cos(a) * r, Math.sin(a) * r, (f.sea ? 2.6 : 0.7) + 0.25 * (i % 3), f.sea ? sheen : this.crude);
      if (f.sea) continue;
      const b = new THREE.Mesh(bubble, this.crude);
      b.position.set(Math.cos(a * 1.7) * 1.6, 0, Math.sin(a * 1.7) * 1.6);
      bubbles.push(b);
      root.add(b);
    }
    this.group.add(root);
    this.shown.set(f.id, { field: f, root, bubbles, sheen });
  }

  private mark(s: Shown, dist: number) {
    this.unmark(s);
    const root = new THREE.Group();
    const column = glow(OIL);
    const ring = new THREE.Mesh(ringGeo, glow(OIL));
    ring.position.y = 0.2;
    const text = `${fieldLabel(s.field.purity, s.field.sea)} · ${Math.round(dist)} m`;
    const label = textSprite(text, OIL, 0.6);
    label.material.sizeAttenuation = false;
    label.scale.multiplyScalar(0.06);
    label.position.y = 6;
    label.material.opacity = 0;
    root.add(new THREE.Mesh(columnGeo, column), ring, label);
    s.root.add(root);
    s.mark = { root, column, ring, label, dist };
  }

  private unmark(s: Shown) {
    if (!s.mark) return;
    s.root.remove(s.mark.root);
    s.mark.column.dispose();
    (s.mark.ring.material as THREE.Material).dispose();
    disposeSprite(s.mark.label);
    s.mark = undefined;
  }

  private remove(id: number, s: Shown) {
    this.unmark(s);
    this.group.remove(s.root);
    s.sheen.dispose();
    this.shown.delete(id);
  }
}
