import * as T from "three";
import { type Grid, PART_IDS, type Part, POWER, RING, SECTORS, type Sector } from "../../../shared/horizon/corona";
import { additive, type HzPart, lamp, many, paint } from "./models";

const SLOT = (Math.PI * 2) / SECTORS / 4;
/** Where each level of a part sits in its sector: [slot 0..3 along the arc, metres outward, metres from the hole]. */
type Spot = [number, number, number, number?];
const LAYOUT: Record<Part, Spot[][]> = {
  spine: [[0, 1, 2, 3].map((i): Spot => [i, 0, 0])],
  arc: [
    [
      [1, -9.4, -1],
      [2, -9.4, -1],
    ],
    [
      [0, -9.4, -1],
      [3, -9.4, -1],
    ],
    [
      [0.5, -21, -1],
      [1.5, -21, -1],
      [2.5, -21, -1],
    ],
  ],
  lens: [[[1.5, -9.4, -14, 1.35]]],
  radiator: [[[0.5, 5.2, 0]], [[2.5, 5.2, 0]], [[1.5, 5.2, 0]]],
  converter: [[[1.5, 0, 6.2]]],
  transmitter: [[[0.4, 0, 11.5]], [[2.6, 0, 11.5]]],
};
const MESH: Record<Part, [HzPart, HzPart?]> = {
  spine: ["spine_seg"],
  arc: ["arc_seg", "arc_glow"],
  lens: ["lens_unit", "lens_glow"],
  radiator: ["radiator_unit", "radiator_glow"],
  converter: ["converter_unit", "converter_glow"],
  transmitter: ["transmitter_unit", "transmitter_glow"],
};
const q = new T.Quaternion();
const Z = new T.Vector3(0, 0, 1);
/** The matrix of one spot of sector `i`, turned `steps` of 30° away from its true bearing (0: aligned). */
export function spot(out: T.Matrix4, i: number, [slot, dr, dz, scale = 1]: Spot, steps = 0) {
  const a = -Math.PI / 2 + (i * Math.PI * 2) / SECTORS + (slot - 1.5) * SLOT;
  const r = RING.R + dr;
  q.setFromAxisAngle(Z, a - Math.PI / 2 + (steps * Math.PI) / 6);
  return out.compose(
    new T.Vector3(Math.cos(a) * r, RING.Y + Math.sin(a) * r, RING.Z + dz),
    q,
    new T.Vector3(scale, scale, scale),
  );
}
/** The spots the next level of `part` would add (what a construction ghost shows). */
export const nextSpots = (s: Sector, part: Part) => LAYOUT[part][s[part]] ?? [];
export const ghostPart = (p: Part) => MESH[p][0];
const AMBER = [1, 0.6, 0.24] as const;
const COLD = [0.45, 0.9, 1] as const;

/**
 * The Corona de Horizonte up close: every built part instanced along the ring (one draw per kind), the collectors,
 * lenses, radiators and dishes lit by what each sector is doing, and the beams that leave for the receivers.
 */
export class Crown {
  readonly group = new T.Group();
  private key = "";
  private readonly bodies = new Map<string, T.InstancedMesh>();
  private readonly lights = new Map<Part, T.InstancedMesh>();
  private readonly owner = new Map<Part, number[]>();
  private readonly halo = new CrownFar(RING.R - 14, 0.007);
  private readonly beams = new T.InstancedMesh(
    new T.CylinderGeometry(0.9, 0.9, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5),
    additive(...COLD, 0.3),
    SECTORS * 2,
  );
  constructor(private readonly low: boolean) {
    this.halo.group.position.set(0, RING.Y, RING.Z + 2.4);
    this.beams.frustumCulled = false;
    this.group.add(this.halo.group, this.beams);
    for (const p of PART_IDS) {
      const [name, glow] = MESH[p];
      const lod = p === "spine" || p === "arc";
      for (const far of lod ? [false, true] : [false]) {
        const m = many(name, SECTORS * 8, paint(), far);
        this.bodies.set(`${p}${far ? 1 : 0}`, m);
        this.group.add(m);
      }
      if (!glow) continue;
      const light = many(glow, SECTORS * 8, lamp());
      this.lights.set(p, light);
      this.group.add(light);
    }
  }
  /** `show`: seconds into the commissioning sequence (the crown lights by stages), or -1 outside it. */
  update(g: Grid, eye: T.Vector3, t: number, show = -1) {
    const mat = new T.Matrix4();
    const near = g.sectors.map((_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / SECTORS;
      const d = eye.distanceTo(new T.Vector3(Math.cos(a) * RING.R, RING.Y + Math.sin(a) * RING.R, RING.Z));
      return !this.low && d < 170;
    });
    const key = g.sectors.map((s, i) => PART_IDS.map((p) => s[p]).join("") + (near[i] ? "n" : "f")).join();
    if (key !== this.key) {
      this.key = key;
      for (const m of [...this.bodies.values(), ...this.lights.values()]) m.count = 0;
      for (const p of PART_IDS) this.owner.set(p, []);
      g.sectors.forEach((s, i) => {
        for (const p of PART_IDS) {
          const body = this.bodies.get(`${p}${near[i] ? 0 : 1}`) ?? this.bodies.get(`${p}0`)!;
          const light = this.lights.get(p);
          for (const level of LAYOUT[p].slice(0, s[p]))
            for (const where of level) {
              spot(mat, i, where);
              body.setMatrixAt(body.count++, mat);
              if (!light) continue;
              this.owner.get(p)!.push(i);
              light.setMatrixAt(light.count++, mat);
            }
        }
      });
      for (const m of [...this.bodies.values(), ...this.lights.values()]) m.instanceMatrix.needsUpdate = true;
    }
    const ramp = (from: number) => (show < 0 ? 1 : Math.min(1, Math.max(0, (show - from) / 6)));
    const sending = g.flow.orbit + g.flow.ground > 0.5 ? 1 : 0.08;
    const c = new T.Color();
    for (const [p, light] of this.lights) {
      this.owner.get(p)!.forEach((i, n) => {
        const s = g.sectors[i]!;
        const power = s.on ? 0.3 + 0.7 * Math.min(1, s.gross / (POWER.ARC * 3 * POWER.LENS)) : 0;
        const blink = 0.5 + 0.5 * Math.sin(t * 7 + i);
        if (s.fault && !s.on) c.setRGB(blink * 2.4, blink * 0.16, blink * 0.08);
        else if (p === "radiator") {
          const h = s.cool ? Math.min(1.2, s.heat / 70) : 0.02;
          c.setRGB(0.1 + h * 2.4, 0.05 + h * h * 0.7, 0.04);
        } else if (p === "transmitter") c.setRGB(...COLD).multiplyScalar(s.on ? 2.2 * sending * ramp(32) : 0.06);
        else if (p === "converter") c.setRGB(...COLD).multiplyScalar(0.05 + power * 1.8 * ramp(20));
        else c.setRGB(...AMBER).multiplyScalar(0.04 + power * (p === "lens" ? 2.6 * ramp(9) : 2 * ramp(20)));
        light.setColorAt(n, c);
      });
      if (light.instanceColor) light.instanceColor.needsUpdate = true;
    }
    this.beams.count = 0;
    g.sectors.forEach((s, i) => {
      if (!s.on || sending < 1 || ramp(32) <= 0) return;
      for (const level of LAYOUT.transmitter.slice(0, s.transmitter))
        for (const where of level) {
          spot(mat, i, where).decompose(new T.Vector3(), q, new T.Vector3());
          const at = new T.Vector3().setFromMatrixPosition(mat);
          mat.compose(at, new T.Quaternion(), new T.Vector3(1, 1, 1400 * ramp(32)));
          this.beams.setMatrixAt(this.beams.count++, mat);
        }
    });
    this.beams.instanceMatrix.needsUpdate = true;
    this.halo.update(g, t, show);
  }
}

/**
 * The crown from far away (the station, the planet's sky): six thin arcs around the singularity, dark while a sector
 * is only structure and lit when it runs. Twelve triangles each; it never covers the disc it surrounds.
 */
export class CrownFar {
  readonly group = new T.Group();
  private readonly arcs: T.MeshBasicMaterial[] = [];
  constructor(radius: number, thick = 0.007) {
    for (let i = 0; i < SECTORS; i++) {
      const m = additive(0, 0, 0, 1);
      const arc = new T.Mesh(new T.TorusGeometry(radius, radius * thick, 3, 10, SLOT * 4 * 0.9), m);
      arc.rotation.z = -Math.PI / 2 + (i - 0.45) * SLOT * 4;
      this.arcs.push(m);
      this.group.add(arc);
    }
  }
  update(g: Grid, t: number, show = -1) {
    const ramp = show < 0 ? 1 : Math.min(1, Math.max(0, (show - 20) / 8));
    g.sectors.forEach((s, i) => {
      const m = this.arcs[i]!;
      const k = s.on ? (0.5 + 0.5 * Math.min(1, s.gross / 126)) * ramp : 0;
      const blink = s.fault && !s.on ? 0.25 + 0.25 * Math.sin(t * 6) : 0;
      m.visible = s.spine > 0;
      const pulse = 0.88 + 0.12 * Math.sin(t * 2.1 - i * SLOT * 4);
      m.color.setRGB(0.05 + k * pulse * 1.4 + blink, 0.05 + k * pulse * 0.65, 0.06 + k * 0.15);
    });
    this.group.visible = g.sectors.some((s) => s.spine);
  }
}
