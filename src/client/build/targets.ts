import * as T from "three";
import type { Site, Target } from "../../shared/build/dismantle";
import { rayToCable } from "../../shared/cables/catenary";
import { MACHINES } from "../../shared/data/machines";
import { isRoof, isWall, STRUCTURES } from "../../shared/data/structures";
import { t } from "../../shared/i18n/t";
import type { Session } from "../session/Session";
import { structureGeometry } from "../structures/structureLibrary";

export function siteOf(s: Session): Site {
  const states = <V extends { id: number }>(it: Iterable<{ state: V }>) =>
    new Map(Array.from(it, (v) => [v.state.id, v.state]));
  return {
    machine: states(s.machines.placed.values()),
    structure: s.structures.all,
    cable: states(s.machines.cables.values()),
    belt: states(s.belts.laid.values()),
    pipe: states(s.pipes.laid.values()),
    rail: states(s.railway.track.laid.values()),
  };
}
export function category(target: Target, s: Session) {
  if (target.kind === "machine") {
    const m = s.machines.placed.get(target.id)?.state;
    return m && MACHINES[m.type].name;
  }
  if (target.kind === "structure") {
    const p = s.structures.all.get(target.id);
    return (
      p && (isWall(p.type) ? t("prompts.tgtWalls") : isRoof(p.type) ? t("prompts.tgtRoofs") : STRUCTURES[p.type].name)
    );
  }
  return {
    belt: t("prompts.tgtBelts"),
    pipe: t("prompts.tgtPipes"),
    rail: t("prompts.tgtRails"),
    cable: t("prompts.tgtCables"),
  }[target.kind];
}
export function pick(s: Session, o: T.Vector3, d: T.Vector3) {
  const reach = 36,
    ray = new T.Raycaster(o, d, 0, reach);
  const floor = s.structures.aim(o, d, reach);
  let hit: Target | undefined = floor ? { kind: "structure", id: floor.piece.id } : undefined;
  if (floor) ray.far = o.distanceTo(floor);
  const machine = s.machines.aimHit(o, d, ray.far);
  if (machine) {
    hit = { kind: "machine", id: machine.machine.id };
    ray.far = machine.t;
  }
  for (const z of s.machines.zipCables()) {
    const h = rayToCable(o, d, z.pa, z.pb, ray.far, 0.2, z.profile);
    if (h) {
      hit = { kind: "cable", id: z.id };
      ray.far = h.t;
    }
  }
  const check = (kind: Target["kind"], id: number, object: T.Object3D) => {
    const h = ray.intersectObject(object)[0];
    if (h) {
      hit = { kind, id };
      ray.far = h.distance;
    }
  };
  for (const [id, b] of s.belts.laid) check("belt", id, b.mesh);
  for (const [id, p] of s.pipes.laid) check("pipe", id, p.mesh);
  for (const [id, r] of s.railway.track.laid) check("rail", id, r.group.children[0]);
  return hit;
}
const red = new T.MeshBasicMaterial({
  color: 0xff281b,
  transparent: true,
  opacity: 0.66,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -3,
  polygonOffsetUnits: -3,
  side: T.DoubleSide,
});
export function highlight(s: Session, t: Target) {
  const group = new T.Group(),
    id = t.id;
  if (t.kind === "structure") {
    const p = s.structures.all.get(id)!;
    const m = new T.Mesh(structureGeometry(p.type), red);
    m.position.set(p.x, p.y, p.z);
    m.rotation.y = p.rot;
    group.add(m);
  } else {
    const obj =
      t.kind === "machine"
        ? s.machines.placed.get(id)?.view.group
        : t.kind === "rail"
          ? s.railway.track.laid.get(id)?.group.children[0]
          : t.kind === "belt"
            ? s.belts.laid.get(id)?.mesh
            : t.kind === "pipe"
              ? s.pipes.laid.get(id)?.mesh
              : s.machines.cables.get(id)?.mesh;
    obj?.updateWorldMatrix(true, true);
    obj?.traverseVisible((child) => {
      if (!(child instanceof T.Mesh)) return;
      const ghost = new T.Mesh(child.geometry, red);
      ghost.applyMatrix4(child.matrixWorld);
      group.add(ghost);
    });
  }
  group.renderOrder = 8;
  return group;
}
