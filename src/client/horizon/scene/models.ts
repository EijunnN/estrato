import * as T from "three";
import { createSuitMaterial } from "../../character/suitMaterial";
import { machineGeometry, machineLodGeometry } from "../../machines/machineLibrary";

/** Meshes of assets/horizon/horizon.glb (tools/blender/horizon/build.py), loaded with the machines. */
export type HzPart =
  | ("umbra_body" | "umbra_ring" | "umbra_fins" | "umbra_glow")
  | ("yard_keel" | "yard_arms" | "yard_dock" | "yard_lights")
  | ("anchor_body" | "anchor_core" | "beacon_body" | "beacon_glow" | "depot_body" | "bay_body")
  | ("forge_body" | "forge_glow" | "probe_body" | "probe_glow" | "spine_seg" | "arc_seg" | "arc_glow")
  | ("lens_unit" | "lens_glow" | "radiator_unit" | "radiator_glow" | "converter_unit" | "converter_glow")
  | ("transmitter_unit" | "transmitter_glow");
export const geo = (name: HzPart, low = false): T.BufferGeometry =>
  (low && machineLodGeometry(name as never)) || machineGeometry(name as never);

/** The baked paint of the project's hardware: graphite and steel with the tinted trim in amber. */
let body: T.MeshStandardMaterial | undefined;
export const paint = () => {
  body ??= createSuitMaterial(31, false);
  body.envMapIntensity = 0.6;
  return body;
};
/** A light that can be dimmed or recoloured: the baked colour times `color` (above 1 it blooms where there is bloom). */
export const lamp = (r = 1, g = 1, b = 1) =>
  new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(r, g, b), toneMapped: false });
export const additive = (r: number, g: number, b: number, opacity = 1) =>
  new T.MeshBasicMaterial({
    ...{ color: new T.Color(r, g, b), transparent: true, opacity, blending: T.AdditiveBlending },
    ...{ depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false },
  });
export const part = (name: HzPart, mat: T.Material = paint(), low = false) => new T.Mesh(geo(name, low), mat);
/** `count` copies of a part in one draw. */
export function many(name: HzPart, count: number, mat: T.Material = paint(), low = false) {
  const m = new T.InstancedMesh(geo(name, low), mat, count);
  m.count = 0;
  m.frustumCulled = false;
  return m;
}

/** ESTRATO UMBRA: nose toward -Z (the way in), its stabiliser ring turning and its engines lit by `thrust`. */
export class Ship {
  readonly root = new T.Group();
  private readonly ring = part("umbra_ring");
  private readonly flame = lamp(0, 0, 0);
  private readonly hull: T.Mesh;
  private readonly far: T.Mesh;
  constructor() {
    const turn = new T.Group();
    turn.rotation.y = Math.PI;
    this.hull = part("umbra_body");
    this.far = part("umbra_body", paint(), true);
    turn.add(this.hull, this.far, this.ring, part("umbra_fins"), part("umbra_glow", this.flame));
    this.root.add(turn);
  }
  /** `inward`: heading for the singularity (nose -Z); on the way back it comes about. */
  update(dt: number, thrust: number, eye: T.Vector3, inward = true) {
    const to = inward ? 0 : Math.PI;
    this.root.rotation.y += (to - this.root.rotation.y) * Math.min(1, dt * 0.9);
    this.ring.rotation.z += dt * (0.25 + thrust * 1.6);
    const k = 0.25 + thrust * 2.6 + (thrust > 0.05 ? Math.random() * 0.25 : 0);
    this.flame.color.setRGB(k, k * 0.72, k * 0.42);
    const near = eye.distanceTo(this.root.position) < 220;
    this.hull.visible = near;
    this.far.visible = !near;
  }
}
/** The shipyard as far as it has been built (1 keel, 2 arms and cranes, 3 cradle and lights). */
export function yard(stage: number, low = false) {
  const g = new T.Group();
  if (stage >= 1) g.add(part("yard_keel", paint(), low));
  if (stage >= 2) g.add(part("yard_arms", paint(), low));
  if (stage >= 3) g.add(part("yard_dock", paint(), low), part("yard_lights", lamp(1.6, 1.6, 1.6)));
  return g;
}
/** Where the ship is along a leg (k: 0 at the yard, 1 at the base), as metres still to go on each side. */
export const ease = (k: number) => k * k * (3 - 2 * k);
export const BERTH = new T.Vector3(27, 3, 0);
export const WAY = 2600;
