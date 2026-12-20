import * as T from "three";
import { roadProfile } from "../../shared/freight/corridor";
import type { MachineState } from "../../shared/net/protocol";
import { FleetView } from "../heavy/FleetView";
import { tanker } from "../heavy/models";
import type { Machines } from "../machines/Machines";
import type { WorldScene } from "../world/WorldScene";
import { gantry, Kit, titan } from "./models";
import { signal } from "./signal";

let cistern: T.Group | undefined;
let truck: T.Group | undefined, hub: T.Group | undefined;
type Run = { tank: boolean; group: T.Group; body: T.Group; to: number; length: number; pos: number; ys: number[] };
/** Keep both bogies on the pavement, even on the shortest route. */
export function roadPosition(length: number, fraction: number) {
  const margin = Math.min(0.5, 4.2 / length);
  return margin + (1 - 2 * margin) * fraction;
}
export class FreightView {
  readonly group = new T.Group();
  private fleet = new FleetView(this.group);
  private sites = new Map<number, { root: T.Group; set: (stop: boolean) => void; arch?: T.Group }>();
  private roads = new Map<number, Run>();
  private refresh = 0;
  constructor(
    private machines: Machines,
    private scene: WorldScene,
  ) {}
  update(dt: number) {
    this.fleet.update(dt, this.machines, this.scene.world);
    this.refresh -= dt;
    if (this.refresh <= 0) {
      this.refresh = 0.25;
      for (const [id, v] of this.sites)
        if (!this.machines.placed.has(id)) {
          v.root.removeFromParent();
          this.sites.delete(id);
        }
      for (const { state: m, view } of this.machines.placed.values()) {
        if (m.type !== "train_station" && m.type !== "rail_pillar") continue;
        let v = this.sites.get(m.id);
        if (!v) {
          const root = new T.Group(),
            mast = signal();
          root.position.copy(view.group.position);
          root.rotation.y = m.rot;
          const x = m.type === "train_station" ? -2.95 : 1.9,
            z = m.type === "train_station" ? 7 : 0;
          mast.group.position.set(x, 0, z);
          root.add(mast.group);
          this.group.add(root);
          v = { root, set: mast.set };
          this.sites.set(m.id, v);
        }
        v.set(!!m.red);
        if (m.freight?.hub && !v.arch) {
          hub ??= gantry();
          v.arch = hub.clone();
          v.root.add(v.arch);
        }
        if (v.arch) v.arch.visible = !!m.freight?.hub;
        const b = this.machines.placed.get(m.road?.to ?? -1)?.state;
        if (b && !this.roads.has(m.id)) this.build(m, b);
      }
    }
    for (const [id, run] of this.roads) {
      const r = this.machines.placed.get(id)?.state.road;
      if (!r || !!r.tank !== run.tank || r.to !== run.to || !this.machines.placed.has(r.to)) {
        run.group.removeFromParent();
        run.body.removeFromParent();
        run.group.traverse((o) => {
          if (o instanceof T.Mesh) o.geometry.dispose();
        });
        this.scene.colliders.removeOwner(`road:${id}`);
        this.roads.delete(id);
        continue;
      }
      const dest = roadPosition(run.length, r.returning ? 1 - r.progress : r.progress) * (run.ys.length - 1);
      run.pos = T.MathUtils.lerp(run.pos, dest, 1 - Math.exp(-dt * 9));
      for (const child of run.body.children)
        if (child.name === "axle")
          child.rotation.x =
            ((r.returning ? run.ys.length - 1 - run.pos : run.pos) * run.length) / ((run.ys.length - 1) * 0.76);
      const i = Math.min(run.ys.length - 2, Math.floor(run.pos));
      const y = run.ys[i]!,
        rise = run.ys[i + 1]! - y;
      const step = run.length / (run.ys.length - 1);
      run.body.position.set(0, y + rise * (run.pos - i), run.pos * step);
      run.body.rotation.set(-Math.atan2(rise, step), r.returning ? Math.PI : 0, 0, "XYZ");
    }
  }
  private build(a: MachineState, b: MachineState) {
    const { x, z, yaw, sin, cos, n, step, length, ys } = roadProfile(a, b, this.scene.world);
    if (length < 1) return;
    const k = new Kit();
    for (let i = 0; i < n; i++) {
      const low = ys[i]!,
        high = ys[i + 1]!,
        tilt = -Math.atan2(high - low, step);
      const at = (i + 0.5) * step,
        y = (low + high) / 2,
        d = Math.hypot(step, high - low);
      k.box(0, y - 0.16, at, 5.5, 0.32, d + 0.06, 0x444956, false, tilt);
      for (const side of [-1, 1]) {
        k.box(2.42 * side, y + 0.016, at, 0.115, 0.025, d, 0xffbb33, false, tilt);
        k.box(2.65 * side, y + 0.12, at, 0.16, 0.28, d, 0x80919c, false, tilt);
        if (i % 2 === 0) k.box(2.65 * side, y + 0.3, at, 0.15, 0.08, 0.56, 0xff8a20, true, tilt);
      }
      const px = x + at * sin,
        pz = z + at * cos;
      const depth = y - this.scene.world.height(px, pz);
      if (depth > 0.45) k.box(0, y - depth / 2 - 0.2, at, 3.8, depth + 0.2, 1.2, 0x69717d);
      this.scene.colliders.add(
        {
          x: px,
          z: pz,
          bottom: Math.min(low, high) - 0.32,
          top: Math.max(low, high),
          radius: 4,
          full: true,
          box: { sin, cos, hx: 2.75, hz: step / 2 },
          ramp: { low, high, depth: 0.32 },
        },
        `road:${a.id}`,
      );
    }
    if (a.road?.tank) cistern ??= tanker();
    else truck ??= titan();
    const group = k.mesh(),
      body = (a.road?.tank ? cistern! : truck!).clone();
    group.position.set(x, 0, z);
    group.rotation.y = yaw;
    group.add(body);
    this.group.add(group);
    this.roads.set(a.id, {
      group,
      body,
      ys,
      length,
      tank: !!a.road?.tank,
      to: b.id,
      pos: a.road ? roadPosition(length, a.road.returning ? 1 - a.road.progress : a.road.progress) * n : 0,
    });
  }
}
