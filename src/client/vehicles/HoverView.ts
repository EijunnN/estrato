import * as T from "three";
import { altOf, HOVER, isHover, PODS } from "../../shared/vehicles/hover";
import type { RoverState } from "../../shared/vehicles/rover";
import { soft } from "../gravity/GravityWorld";
import { machineGeometry } from "../machines/machineLibrary";
import { machineMaterial } from "../materials/industrialMaterial";
import { RoverView } from "./RoverView";

const lens = new T.BoxGeometry();
const disc = new T.CircleGeometry(1, 28).rotateX(Math.PI / 2); // faces down
const glow = (r: number, g: number, b: number) =>
  new T.MeshBasicMaterial({
    color: new T.Color(r, g, b),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
const white = new T.MeshBasicMaterial({ color: new T.Color(5, 4.6, 4) });
const red = new T.MeshBasicMaterial({ color: new T.Color(5, 0.15, 0.05) });
const port = new T.MeshBasicMaterial({ color: new T.Color(4, 0.1, 0.1) });
const starboard = new T.MeshBasicMaterial({ color: new T.Color(0.1, 4, 0.5) });

/**
 * A Hover Explorer in the world: the hull and its four thruster pods (gravity.glb, nose +Z, turned to drive toward
 * -Z like the Rover), the emitter discs under the pods that brighten with the throttle, the pool of light they throw on
 * whatever is below, navigation lights, headlamps and brake lights. It bobs on its field and the pods lean as it flies.
 */
export class HoverView {
  readonly group = new T.Group();
  readonly lamps = new T.Group();
  readonly brakes = new T.Group();
  /** Where the pilot sits, in the group's frame. */
  readonly seat = new T.Vector3(0, 0.62, -0.35);
  private readonly hull = new T.Group();
  private readonly pods: T.Mesh[] = [];
  private readonly jets = glow(1.6, 1.1, 4.2);
  private readonly pool = soft(new T.Color(0.5, 0.36, 1.5));
  private readonly shine = new T.Mesh(new T.CircleGeometry(1, 36).rotateX(-Math.PI / 2), this.pool);
  private readonly nav = new T.Group();
  private t = Math.random() * 9;
  private thrust = 0;

  constructor(hue: number, ghost?: T.MeshBasicMaterial) {
    const mat = ghost ?? machineMaterial(hue);
    this.hull.rotation.y = Math.PI;
    this.hull.add(new T.Mesh(machineGeometry("hover_body"), mat));
    for (const [x, z] of PODS) {
      const pod = new T.Mesh(machineGeometry("hover_pod"), mat);
      pod.position.set(x, 0.75, z);
      this.pods.push(pod);
      this.hull.add(pod);
      if (ghost) continue;
      const jet = new T.Mesh(disc, this.jets);
      jet.position.y = -0.3;
      jet.scale.setScalar(0.46);
      pod.add(jet);
    }
    this.group.add(this.hull);
    if (ghost) return;
    this.group.traverse((o) => {
      if (o instanceof T.Mesh && o.material === mat) o.castShadow = o.receiveShadow = true;
    });
    this.group.add(this.lamps, this.brakes, this.nav, this.shine);
    for (const i of [-1, 1]) {
      const front = new T.Mesh(lens, white);
      front.scale.set(0.34, 0.1, 0.05);
      front.position.set(i * 0.72, 1.02, -2.3);
      const rear = new T.Mesh(lens, red);
      rear.scale.set(0.3, 0.12, 0.05);
      rear.position.set(i * 0.78, 1.1, 2.28);
      const tip = new T.Mesh(lens, i < 0 ? port : starboard);
      tip.scale.setScalar(0.09);
      tip.position.set(i * 2.05, 1.0, 0);
      this.lamps.add(front);
      this.brakes.add(rear);
      this.nav.add(tip);
    }
  }

  update(r: RoverState, dt: number, local: boolean) {
    const g = this.group;
    const k = local || !g.visible ? 1 : 1 - Math.exp(-14 * dt);
    this.t += dt;
    g.visible = true;
    const bob = Math.sin(this.t * 1.7) * 0.045 + Math.sin(this.t * 2.9) * 0.02;
    g.position.lerp(new T.Vector3(r.x, r.y + bob, r.z), k);
    g.quaternion.slerp(new T.Quaternion().setFromEuler(new T.Euler(r.pitch, r.yaw, r.roll, "YXZ")), k);
    this.lamps.visible = r.lights;
    this.brakes.visible = r.braking;
    this.nav.visible = Math.sin(this.t * 5) > -0.5; // a slow double blink
    const pace = Math.min(1, Math.abs(r.speed) / HOVER.TOP);
    const want = r.driver === null ? 0.28 : 0.55 + pace * 0.75 + (Math.abs(r.speed) > HOVER.TOP + 1 ? 0.8 : 0);
    this.thrust += (want - this.thrust) * (1 - Math.exp(-6 * dt));
    const flick = 1 + Math.sin(this.t * 31) * 0.05;
    this.jets.opacity = Math.min(1, this.thrust * flick);
    this.pods.forEach((pod, i) => {
      // The hull is turned half round: its own +Z pods are the vehicle's front ones.
      const front = i >= 2;
      pod.rotation.set(-Math.sign(r.speed) * pace * 0.38, front ? -r.steer * 0.3 : 0, 0, "YXZ");
    });
    // The pool of light under it: wide and faint when high, tight and bright when it skims.
    const alt = isHover(r) ? altOf(r) : HOVER.MIN_ALT;
    this.shine.position.y = -alt + 0.08;
    this.shine.scale.setScalar(2.2 + alt * 0.55);
    this.pool.uniforms.uGain!.value = (0.9 * this.thrust) / (0.6 + alt * 0.4);
  }
}

export type VehicleView = RoverView | HoverView;
/** The view for a vehicle of its kind (`ghost`: the see-through one shown while placing). */
export const vehicleView = (r: Pick<RoverState, "kind" | "hue">, ghost?: T.MeshBasicMaterial): VehicleView =>
  isHover(r) ? new HoverView(r.hue, ghost) : new RoverView(r.hue, ghost);
