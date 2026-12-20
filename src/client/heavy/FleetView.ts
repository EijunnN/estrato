import * as T from "three";
import { fraction, type Service, sample } from "../../shared/freight/fleet";
import type { Heightfield } from "../../shared/rules/beltCurve";
import { titan } from "../freight/titan";
import type { Machines } from "../machines/Machines";
import { aircraft } from "./models";

type View = { body: T.Group; kind: Service["kind"]; pos: number; target: number; ceiling: number };
const prototypes = new Map<string, T.Group>();
function spawn(s: Service, world: Heightfield): View {
  const kind = s.kind;
  if (!prototypes.has(kind)) prototypes.set(kind, kind === "record" ? titan() : aircraft(kind === "dig"));
  const body = prototypes.get(kind)!.clone();
  let ceiling = 0;
  if (kind !== "record")
    for (let i = 0; i <= Math.ceil(s.length / 12); i++) {
      const p = sample(s.path, i * 12);
      ceiling = Math.max(ceiling, world.height(p.x, p.z) + 42);
    }
  if (kind === "dig") body.scale.setScalar(0.78);
  return { body, kind, pos: fraction(s), target: s.target, ceiling };
}
export class FleetView {
  private active = new Map<number, View>();
  private refresh = 0;
  constructor(private root: T.Group) {}
  update(dt: number, machines: Machines, world: Heightfield) {
    this.refresh -= dt;
    if (this.refresh <= 0) {
      this.refresh = 0.3;
      for (const [id, m] of machines.placed) {
        const s = m.state.freight?.service;
        if (!s || this.active.has(id)) continue;
        const v = spawn(s, world);
        this.active.set(id, v);
        this.root.add(v.body);
      }
    }
    for (const [id, v] of this.active) {
      const s = machines.placed.get(id)?.state.freight?.service;
      if (!s || v.kind !== s.kind || v.target !== s.target) {
        v.body.removeFromParent();
        this.active.delete(id);
        continue;
      }
      const g = v.body,
        ground = s.kind === "record";
      v.pos = T.MathUtils.lerp(v.pos, fraction(s), 1 - Math.exp(-dt * 10));
      const margin = ground ? Math.min(12, s.length * 0.32) : 0;
      const dist = margin + v.pos * (s.length - 2 * margin);
      const p = sample(s.path, dist),
        yaw = p.yaw + (s.returning ? Math.PI : 0);
      const delta = yaw - g.rotation.y;
      g.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-8 * dt));
      if (ground) {
        const a = sample(s.path, dist - 2.6),
          b = sample(s.path, dist + 2.6);
        const low = world.height(a.x, a.z),
          high = world.height(b.x, b.z);
        g.position.set(p.x, (low + high) / 2, p.z);
        g.rotation.order = "YXZ";
        g.rotation.x = Math.atan2(low - high, 5.2) * (s.returning ? -1 : 1);
      } else {
        const a = s.path[0]!,
          b = s.path.at(-1)!;
        const start = world.height(a.x, a.z) + 13,
          end = world.height(b.x, b.z) + (s.kind === "dig" ? 1.2 : 13);
        const rise = Math.min(1, dist / Math.min(48, s.length * 0.5)),
          fall = Math.min(1, (s.length - dist) / Math.min(48, s.length * 0.5));
        const h = v.ceiling - (v.ceiling - start) * (1 - rise) ** 2 - (v.ceiling - end) * (1 - fall) ** 2;
        g.position.set(p.x, h, p.z);
        g.rotation.z = Math.sin(delta) * -0.14;
      }
      for (const o of g.children) {
        if (o.name === "fan") o.rotation.y += dt * 19;
        if (o.name === "auger") o.rotation.y += dt * (s.progress === 1 ? 10 : 1);
        if (o.name === "axle") o.rotation.x = (dist / 0.76) * (s.returning ? -1 : 1);
      }
    }
  }
}
