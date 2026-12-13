import * as T from "three";
import type { Plant } from "../../shared/physics/energy";
import { damp } from "../../shared/util/math";
import type { MachineLook } from "../machines/MachineView";
import { dimmable } from "../materials/industrialMaterial";

// Shared shapes in plant-local metres (stellar.py): the fusion raceway, the annihilator's axis and its dark core.
const raceway = new T.TorusGeometry(2.9, 0.52, 8, 40).rotateX(Math.PI / 2).scale(1, 0.62, 1);
const bead = new T.SphereGeometry(0.17, 8, 6);
const axis = new T.CylinderGeometry(0.11, 0.11, 5.04, 8, 1, true);
const shell = new T.SphereGeometry(1.34, 20, 12);
// A broken spark from the core's surface out to the orbital rings.
const spark = new T.BufferGeometry().setFromPoints(
  Array.from({ length: 12 }, (_, i) => {
    const u = i / 11;
    const k = Math.sin(u * Math.PI) * 0.16;
    return new T.Vector3(1.13 + u * 1.08, k * Math.cos(i * 17), k * Math.sin(i * 9));
  }),
);
const AMBER = new T.Color(2.6, 1.25, 0.32);
const VIOLET = new T.Color(2.1, 0.9, 3.2);
const CYAN = new T.Color(0.7, 2.4, 3);
const additive = (color: T.Color) =>
  new T.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });

/** Height the annihilator's core rests at without fuel, below where it floats (m). */
export const REST = -0.95;

/**
 * What a stellar plant shows of its real state: the fusion plasma only exists while it has fuel and water, turns and
 * pulses faster with the load; the annihilator's core floats (it rests on its cradle when the plant is dead), its
 * rings spin with the load and sparks jump only while it gives power.
 */
export class PlantFx {
  /** 0 dead .. 1 lit: follows `powered`, a little slower than the lamps. */
  level = 0;
  private angle = 0;
  private readonly own: T.Material[] = [];
  private readonly nodes: T.Object3D[] = [];
  private readonly glow: T.MeshBasicMaterial;
  private readonly beads = new T.Group();
  private readonly beam?: T.MeshBasicMaterial;
  private readonly sparks: T.Line[] = [];
  /** The plant's own paint: its baked lights follow its state (dim when dead, full under load). */
  private readonly lights: { value: number };
  private readonly paint: T.Material | T.Material[];

  constructor(
    private readonly type: Plant,
    private readonly rotor: T.Mesh,
    private readonly body: T.Mesh,
    group: T.Group,
  ) {
    this.paint = body.material;
    const own = dimmable(body.material);
    this.lights = own.gain;
    this.own.push(own.material);
    body.material = rotor.material = own.material;
    const mine = <M extends T.Material>(m: M) => {
      this.own.push(m);
      return m;
    };
    const add = <O extends T.Object3D>(o: O, to: T.Object3D = group) => {
      to.add(o);
      this.nodes.push(o);
      return o;
    };
    if (type === "fusion") {
      this.glow = mine(additive(AMBER));
      add(new T.Mesh(raceway, this.glow)).position.y = 4.27;
      const hot = mine(additive(new T.Color(3, 2.2, 1.1)));
      hot.opacity = 1;
      for (let i = 0; i < 3; i++) {
        const b = new T.Mesh(bead, hot);
        b.position.setFromCylindricalCoords(2.9, (i * Math.PI * 2) / 3, 0);
        this.beads.add(b);
      }
      add(this.beads).position.y = 4.27;
      return;
    }
    this.glow = mine(additive(VIOLET));
    this.glow.side = T.BackSide;
    add(new T.Mesh(shell, this.glow), rotor).position.y = 5.86;
    this.beam = mine(additive(VIOLET));
    add(new T.Mesh(axis, this.beam)).position.y = 5.97;
    const line = mine(
      new T.LineBasicMaterial({ color: CYAN, transparent: true, blending: T.AdditiveBlending, depthWrite: false }),
    );
    for (let i = 0; i < 2; i++) {
      const s = add(new T.Line(spark, line), rotor);
      s.position.y = 5.86;
      this.sparks.push(s);
    }
  }

  apply(look: MachineLook, dt: number, time: number) {
    const load = look.working ? Math.max(0, Math.min(1, look.load)) : 0;
    this.level = damp(this.level, look.powered || look.working ? 1 : 0, 1.3, dt);
    const lit = this.level;
    const pulse = 0.5 + 0.5 * Math.sin(time * (2.2 + 5 * load));
    this.lights.value = 0.1 + lit * (0.42 + 0.4 * load + 0.08 * load * pulse);
    if (this.type === "fusion") {
      this.angle += dt * (0.18 + 1.5 * load) * lit;
      this.rotor.rotation.y = this.angle;
      this.rotor.visible = lit > 0.04; // no fuel or water: no plasma in the raceway
      // Ignition flares as the plasma forms; after that the halo follows the load.
      this.glow.opacity = lit * (0.07 + 0.2 * load + 0.1 * load * pulse) + 0.7 * lit * (1 - lit);
      this.beads.visible = load > 0.02;
      this.beads.rotation.y = -time * (0.9 + 3.4 * load);
      return;
    }
    this.angle += dt * (0.12 + 1.05 * load) * lit;
    this.rotor.rotation.y = this.angle;
    this.rotor.position.y = REST * (1 - lit) + Math.sin(time * 1.3) * 0.07 * lit;
    this.glow.opacity = lit * (0.05 + 0.2 * load * (0.7 + 0.3 * pulse));
    if (this.beam) this.beam.opacity = lit * (0.12 + 0.6 * load * (0.8 + 0.2 * pulse));
    this.sparks.forEach((s, i) => {
      // Discrete discharges: rarer at low load, never without one.
      const beat = Math.sin(time * (5.1 + i * 2.3)) + Math.sin(time * (13 + i * 4));
      s.visible = load > 0.02 && beat > 1.55 - 0.9 * load;
      if (s.visible) s.rotation.set(Math.floor(time * 20) * 1.7 + i, Math.floor(time * 9 + i * 3) * 2.4, 0);
    });
  }

  dispose() {
    this.body.material = this.rotor.material = this.paint;
    for (const n of this.nodes) n.removeFromParent();
    for (const m of this.own) m.dispose();
  }
}
