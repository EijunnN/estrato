import * as T from "three";
import { isRouter, onPath, splitPlan } from "../../shared/build/inlineSplit";
import type { MachineType } from "../../shared/data/machines";
import { floorTop } from "../../shared/data/structures";
import { checkPlacement } from "../../shared/rules/placement";
import type { WorldGen } from "../../shared/world/worldgen";
import type { Belts } from "../belts/Belts";
import type { Input } from "../core/Input";
import type { Machines } from "../machines/Machines";
import type { AlignmentGuides } from "./AlignmentGuides";
import { Nudge } from "./nudge";

export function inlineHit(belts: Belts, o: T.Vector3, d: T.Vector3) {
  const ray = new T.Ray(o, d),
    pt = new T.Vector3(),
    a = new T.Vector3(),
    b = new T.Vector3();
  let best = Infinity,
    result: (ReturnType<typeof onPath> & { b: import("../../shared/net/protocol").BeltState; at: number }) | undefined;
  for (const { path, state } of belts.laid.values()) {
    const { points, dist, length } = path;
    for (let i = 1; i < points.length; i++) {
      a.copy(points[i - 1]);
      b.copy(points[i]);
      const miss = ray.distanceSqToSegment(a, b, undefined, pt);
      if (miss > 0.46 ** 2) continue;
      const depth = pt.distanceTo(o);
      const along = dist[i - 1] + pt.distanceTo(a);
      const score = depth + Math.sqrt(miss) * 4;
      if (depth > 20 || score >= best || Math.min(along, length - along) < 2) continue;
      best = score;
      const at = along / length;
      result = { ...onPath(path, at), b: state, at };
    }
  }
  return result;
}
export class MachineLock extends Nudge {
  belt?: ReturnType<typeof inlineHit>;
  override reset() {
    super.reset();
    this.belt = undefined;
  }
}
export function placement(
  type: MachineType,
  rot: number,
  world: WorldGen,
  m: Machines,
  belts: Belts,
  felled: (id: number) => boolean,
  from: T.Vector3,
  yaw: number,
  aim: T.Vector3Like,
  o: T.Vector3,
  d: T.Vector3,
  input: Input,
  n: MachineLock,
  g: AlignmentGuides,
) {
  g.clear();
  const site = { world, structures: m.floors, felled, from };
  const hit = n.locked ? n.belt : isRouter(type) ? inlineHit(belts, o, d) : undefined;
  const y = floorTop(m.floors, aim.x, aim.z, aim.y);
  const snapped = g.snap(
    { type, rot, x: aim.x, y: y ?? world.height(aim.x, aim.z), z: aim.z },
    m.footprints(),
    world,
    !!hit || input.down("sprint") || n.locked,
  );
  const base = { ...aim, ...snapped };
  if (!snapped.aligned && y !== undefined) {
    base.x = Math.round(base.x);
    base.z = Math.round(base.z);
  }
  const pos = n.update(input, yaw, hit ?? base);
  n.belt = n.locked ? hit : undefined;
  if (hit && isRouter(type) && pos.x === hit.x && pos.z === hit.z && belts.laid.has(hit.b.id)) {
    const plan = splitPlan(
      {
        ...site,
        blocked: belts.obstruction(hit.b.id),
        machines: new Map(Array.from(m.footprints(), (v) => [v.id, v])),
      },
      hit.b,
      type,
      hit.at,
    );
    const p =
      typeof plan === "string"
        ? { ok: false as const, reason: plan, x: hit.x, z: hit.z }
        : { ok: true as const, ...plan.mid };
    return {
      p,
      rot: hit.rot,
      inline: { t: "build_inline" as const, type, beltId: hit.b.id, at: hit.at },
      precise: true,
      aim,
    };
  }
  const precise = n.locked || snapped.aligned;
  if (n.locked)
    g.snap(
      { ...pos, type, rot, y: floorTop(m.floors, pos.x, pos.z, pos.y) ?? world.height(pos.x, pos.z) },
      m.footprints(),
      world,
      input.down("sprint"),
      1e-5,
    );
  const p = checkPlacement(world, {
    ...site,
    type,
    x: pos.x,
    z: pos.z,
    aimY: pos.y,
    rot: precise && type !== "hydro" ? undefined : rot,
    machines: m.footprints(),
  });
  return { p, rot: p.ok ? (p.rot ?? rot) : rot, aim: pos, precise, inline: undefined };
}
