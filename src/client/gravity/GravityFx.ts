import * as T from "three";
import type { MachineType } from "../../shared/data/machines";
import { type Gravity, isGravity } from "../../shared/gravity/catalog";
import { FIELD } from "../../shared/gravity/fields";
import type { MachineLook } from "../machines/MachineView";
import type { MachinePart } from "../machines/machineLibrary";
import { LabFx } from "../physics/LabFx";

const orb = new T.SphereGeometry(1, 20, 14);
const ring = new T.TorusGeometry(1, 0.035, 6, 48).rotateX(Math.PI / 2);
const light = (r: number, g: number, b: number) =>
  new T.MeshBasicMaterial({
    color: new T.Color(r, g, b),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
/** How fast each rotor turns (rad per second of work) and where the light of its heart hangs. */
const SPEC: Record<Gravity, { turn: number; heart: [number, number, number] | null; size: number }> = {
  graviton_synth: { turn: 1.6, heart: [0, 4, 0], size: 0.55 },
  field_forge: { turn: 0.9, heart: [0, 2.75, 0], size: 0.4 },
  gravity_field: { turn: 0.7, heart: [0, 4.4, 0], size: 0.5 },
  grav_coupler: { turn: 2.2, heart: [0, 3.7, 0], size: 0.34 },
  grav_anchor: { turn: 0.5, heart: [0, 5.3, 0], size: 0.3 },
  grav_lift: { turn: 1.2, heart: null, size: 0 },
  hover_pad: { turn: 1.8, heart: null, size: 0 },
};

/**
 * The moving parts of the G6 machines (MachineView hands them over): every rotor turns on the machine's axis and floats
 * a little; a ball of light breathes at the heart of the synthesizer, the forge (a flash as each piece is finished),
 * the field generator, the coupler and the anchor, with a ring that widens and fades as it pulses. A field generator
 * being placed carries its radius (`userData.field`) for the build mode's hologram.
 */
export class GravityFx {
  private readonly heart: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial> | null = null;
  private readonly wave: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial> | null = null;
  private level = 0;

  private constructor(
    private readonly type: Gravity,
    private readonly rotor: T.Mesh,
    group: T.Group,
    live: boolean,
  ) {
    const spec = SPEC[type];
    if (!live || !spec.heart) return;
    this.heart = new T.Mesh(orb, light(1.5, 0.9, 3.4));
    this.wave = new T.Mesh(ring, light(0.9, 0.7, 2.6));
    this.heart.position.set(...spec.heart);
    this.wave.position.set(...spec.heart);
    group.add(this.heart, this.wave);
  }

  static for(type: MachineType, part: (name: MachinePart) => T.Mesh, group: T.Group, override?: T.Material) {
    if (!isGravity(type)) return null;
    if (override && type === "gravity_field") group.userData.field = FIELD.DEFAULT;
    return new GravityFx(type, part(`${type}_rotor`), group, !override);
  }

  apply(look: MachineLook, dt: number, time: number, spin: number) {
    const spec = SPEC[this.type];
    this.level += (Number(look.working) - this.level) * Math.min(1, dt * 1.5);
    this.rotor.rotation.y = spin * spec.turn;
    this.rotor.position.y = Math.sin(time * 1.1) * 0.07 * this.level;
    if (!this.heart || !this.wave) return;
    const beat = 0.5 + 0.5 * Math.sin(time * (this.type === "field_forge" ? 6.3 : 2.4));
    const size = spec.size * (0.25 + 0.75 * this.level) * (0.85 + 0.25 * beat);
    this.heart.scale.setScalar(size);
    this.heart.material.opacity = 0.15 + 0.75 * this.level;
    this.heart.visible = look.powered;
    const t = (time * 0.45) % 1;
    this.wave.visible = look.working;
    this.wave.scale.setScalar(spec.size * (1 + 5 * t));
    this.wave.material.opacity = 0.7 * (1 - t) ** 2;
  }

  dispose() {
    for (const m of [this.heart, this.wave]) {
      m?.removeFromParent();
      m?.material.dispose();
    }
  }
}

export const isLabFx = (fx: unknown) => fx instanceof LabFx;
/** The moving parts of the machines of the last two expansions: G5's labs and plants, or G6's. */
export const lateFx = (type: MachineType, part: (name: MachinePart) => T.Mesh, group: T.Group, override?: T.Material) =>
  LabFx.for(type, part, group, override) ?? GravityFx.for(type, part, group, override);
