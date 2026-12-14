import * as T from "three";
import type { HState } from "../../../shared/horizon/model";
import type { Space } from "../../orbit/art/space";
import { CrownFar } from "./crown";
import { ease, lamp, part, Ship, yard } from "./models";

/** The singularity as the station sees it (the axis of orbit/art/sky.ts), and where the shipyard hangs beside it. */
const AXIS = new T.Vector3(0.273, 0.084, -1).normalize();
const YARD = new T.Vector3(66, 27, -24);
const Z = new T.Vector3(0, 0, 1);

/**
 * What the project puts in everybody else's sky: from the station, the shipyard with Umbra in its cradle or on its
 * way, the probes on their orbits and the crown around the disc; from the planet, the crown as a thin ring of light.
 */
export class Outside {
  private readonly sky = new CrownFar(330, 0.012);
  private readonly ring = new CrownFar(150, 0.016);
  private readonly dock = new T.Group();
  private readonly ship = new Ship();
  private readonly probes: [T.Mesh, T.MeshBasicMaterial][] = [];
  private readonly near = new T.Group();
  private stage = -1;
  private home?: T.Scene;
  constructor(
    stage: T.Scene,
    private readonly giant: T.Vector3,
    private readonly low: boolean,
  ) {
    this.sky.group.quaternion.setFromUnitVectors(Z, giant);
    this.ring.group.quaternion.setFromUnitVectors(Z, AXIS);
    stage.add(this.sky.group);
    this.dock.position.copy(YARD);
    for (let i = 0; i < 6; i++) {
      const glow = lamp(0.4, 1.6, 2);
      const body = part("probe_body");
      body.add(part("probe_glow", glow));
      body.scale.setScalar(5);
      this.probes.push([body, glow]);
      this.near.add(body);
    }
    this.near.add(this.dock, this.ship.root, this.ring.group);
  }
  /** `k`: how far Umbra is along its leg (0 at the yard); `show`: seconds into the commissioning, or -1. */
  update(h: HState, t: number, dt: number, k: number, eye: T.Vector3, space: Space | undefined, show: number) {
    this.sky.group.position.copy(eye).addScaledVector(this.giant, 1250);
    this.sky.update(h.grid, t, show);
    if (!space) return;
    if (this.home !== space.scene) {
      this.home = space.scene;
      space.scene.add(this.near);
    }
    if (h.yard !== this.stage) {
      this.stage = h.yard;
      this.dock.clear();
      this.dock.add(yard(h.yard, this.low));
    }
    const cam = space.camera.position;
    this.ring.group.position.copy(cam).addScaledVector(AXIS, 900);
    this.ring.update(h.grid, t, show);
    // The ship leaves its cradle toward the disc and is out of sight well before the leg is half done.
    this.ship.root.visible = !!h.umbra && k < 0.6;
    const out = ease(Math.min(1, k / 0.6));
    this.ship.root.position.copy(YARD).addScaledVector(AXIS, out * out * 5200);
    this.ship.root.position.z -= out * 90;
    this.ship.update(dt, h.umbra?.left ? 1 : 0, cam, !(h.umbra?.left && h.umbra.at === "deep"));
    this.probes.forEach(([body, glow], i) => {
      const p = h.probes.find((q) => q.slot === i);
      body.visible = !!p;
      if (!p) return;
      const a = (i >> 1) * 2.094 + t * (i & 1 ? 0.011 : 0.02);
      const r = i & 1 ? 230 : 120;
      const side = new T.Vector3(1, 0, 0).applyAxisAngle(AXIS, a).multiplyScalar(r);
      body.position.copy(cam).addScaledVector(AXIS, 620).add(side);
      body.rotation.set(t * 0.2, a, 0);
      const live = p.health > 0 ? 0.6 + 0.4 * Math.sin(t * 4 + i) : 0.1;
      glow.color.setRGB(p.health > 0.3 ? 0.4 * live : 2 * live, 1.6 * live * p.health, 2 * live * p.health);
    });
  }
}
