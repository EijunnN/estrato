import * as T from "three";
import { ANOMALY, type AnomalySite, crystalAt } from "../../shared/gravity/anomalies";
import type { WorldGen } from "../../shared/world/worldgen";
import { machineGeometry } from "../machines/machineLibrary";
import { machineMaterial } from "../materials/industrialMaterial";
import { curtain } from "./GravityWorld";

const SHOW = 420;
const COMPASS = 300;
const MOTES = 90;
const BEAM_LIFE = 10;
const VIOLET = new T.Color(0.7, 0.45, 1.8);
const tube = new T.CylinderGeometry(1, 1, 1, 64, 1, true).translate(0, 0.5, 0);
const spark = new T.PointsMaterial({
  color: new T.Color(1.5, 1.1, 3),
  size: 0.2,
  transparent: true,
  blending: T.AdditiveBlending,
  depthWrite: false,
});
const halo = new T.MeshBasicMaterial({
  color: new T.Color(1.2, 0.7, 2.6),
  transparent: true,
  opacity: 0.35,
  blending: T.AdditiveBlending,
  depthWrite: false,
});
const orb = new T.SphereGeometry(0.9, 12, 8);

interface Shown {
  site: AnomalySite;
  root: T.Group;
  rocks: T.Mesh[];
  crystals: T.Group[];
  motes: T.Points;
  veil: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
}

/**
 * The gravity anomalies in sight (shared/gravity/anomalies.ts): a small island and boulders hanging and turning
 * slowly over the ground, motes of light rising through the zone, a faint veil that marks where weight changes (a
 * scanner pulse lights it up for a few seconds), and the gravitonic fragments in orbit, which E collects once.
 */
export class AnomalyField {
  readonly group = new T.Group();
  private readonly shown = new Map<number, Shown>();
  private readonly stone = machineMaterial(0.74);
  private near: AnomalySite[] = [];
  private wait = 0;
  private time = 0;
  private lastAge = Number.POSITIVE_INFINITY;
  private beam = BEAM_LIFE;
  private readonly to = new T.Vector3();

  constructor(
    private readonly world: WorldGen,
    private readonly taken: ReadonlySet<number>,
    private readonly scanner: { age: number },
  ) {}

  update(dt: number, at: { x: number; z: number }) {
    this.time += dt;
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait = 1;
      this.near = this.world.anomalies.near(at.x, at.z, SHOW);
      const keep = new Set(this.near.map((s) => s.id));
      for (const [id, s] of this.shown) {
        if (keep.has(id)) continue;
        this.group.remove(s.root);
        s.motes.geometry.dispose();
        s.veil.material.dispose();
        this.shown.delete(id);
      }
      for (const s of this.near) if (!this.shown.has(s.id)) this.add(s);
    }
    if (this.scanner.age < this.lastAge) this.beam = 0;
    this.lastAge = this.scanner.age;
    this.beam += dt;
    const pulse = this.beam < BEAM_LIFE ? 1 - this.beam / BEAM_LIFE : 0;
    const t = this.time;
    for (const s of this.shown.values()) {
      s.site.rocks.forEach((r, i) => {
        const rock = s.rocks[i]!;
        rock.position.y = r.y + Math.sin(t * 0.5 + i * 1.7) * (0.25 + 0.1 * r.size);
        rock.rotation.y = t * r.spin + i;
      });
      s.crystals.forEach((c, k) => {
        c.visible = !this.taken.has(s.site.crystals[k]!);
        const p = crystalAt(s.site, k, t);
        c.position.set(p.x - s.site.x, p.y - s.site.y, p.z - s.site.z);
        c.rotation.y = t * 0.8 + k;
      });
      const pos = s.motes.geometry.getAttribute("position") as T.BufferAttribute;
      for (let i = 0; i < MOTES; i++) pos.setY(i, (pos.getY(i) + dt * (0.6 + (i % 5) * 0.25)) % 18);
      pos.needsUpdate = true;
      s.veil.material.uniforms.uTime!.value = t;
      s.veil.material.uniforms.uGain!.value = 0.16 + 1.1 * pulse;
      s.veil.scale.y = 12 + 60 * pulse;
    }
  }

  /** The fragment the crosshair is on, within reach, if any. */
  aimed(eye: T.Vector3, fwd: T.Vector3): number | null {
    let best: number | null = null;
    let score = 0.9;
    for (const s of this.near)
      s.crystals.forEach((id, k) => {
        if (this.taken.has(id)) return;
        const p = crystalAt(s, k, this.time);
        this.to.set(p.x - eye.x, p.y + 0.5 - eye.y, p.z - eye.z);
        if (this.to.length() > ANOMALY.REACH) return;
        const dot = this.to.normalize().dot(fwd);
        if (dot > score) [best, score] = [id, dot];
      });
    return best;
  }

  /** Anomalies for the compass: the near ones that still hold a fragment. */
  marks(at: { x: number; z: number }) {
    return this.near
      .filter((s) => Math.hypot(s.x - at.x, s.z - at.z) < COMPASS && s.crystals.some((c) => !this.taken.has(c)))
      .map((s) => ({ id: s.crystals[0]!, x: s.x, y: s.y + 8, z: s.z }));
  }

  private add(site: AnomalySite) {
    const root = new T.Group();
    root.position.set(site.x, site.y, site.z);
    const rocks = site.rocks.map((r, i) => {
      const rock = new T.Mesh(machineGeometry("anomaly_rock"), this.stone);
      rock.position.set(r.x, r.y, r.z);
      rock.scale.set(r.size, r.size * (i ? 0.8 + (i % 3) * 0.2 : 0.55), r.size);
      rock.castShadow = true;
      return rock;
    });
    const crystals = site.crystals.map(() => {
      const g = new T.Group();
      const c = new T.Mesh(machineGeometry("anomaly_crystal"), this.stone);
      c.position.y = -0.6;
      g.add(c, new T.Mesh(orb, halo));
      return g;
    });
    const at = new Float32Array(MOTES * 3);
    for (let i = 0; i < MOTES; i++) {
      const a = i * 2.399;
      const d = Math.sqrt((i + 0.5) / MOTES) * site.radius;
      at.set([Math.cos(a) * d, (i * 7.3) % 18, Math.sin(a) * d], i * 3);
    }
    const motes = new T.Points(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(at, 3)), spark);
    const veil = new T.Mesh(tube, curtain(VIOLET, 2));
    veil.scale.set(site.radius, 12, site.radius);
    veil.position.y = -1.5;
    veil.renderOrder = 3;
    root.add(...rocks, ...crystals, motes, veil);
    this.group.add(root);
    this.shown.set(site.id, { site, root, rocks, crystals, motes, veil });
  }
}
