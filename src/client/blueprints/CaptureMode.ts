import * as THREE from "three";
import { type Blueprint, countPieces, excluded, LIMIT } from "../../shared/blueprints/blueprint";
import { isBlueprint } from "../../shared/blueprints/codec";
import { beltTier } from "../../shared/data/ports";
import { isDeck } from "../../shared/data/structures";
import { t } from "../../shared/i18n/t";
import type { Vec3 } from "../../shared/rules/beltCurve";
import { machineGroundY } from "../../shared/rules/placement";
import type { WorldGen } from "../../shared/world/worldgen";
import type { Session } from "../session/Session";

const corner = (a: Vec3) => ({ x: Math.round(a.x), y: a.y, z: Math.round(a.z) });
const bound = (d: number) => Math.max(-LIMIT.size, Math.min(LIMIT.size, d));
export function capture(s: Session, world: WorldGen, a: Vec3, b: Vec3): Blueprint {
  const inside = (o: Vec3) =>
    o.x >= a.x && o.x <= b.x && o.z >= a.z && o.z <= b.z && o.y >= a.y - 0.1 && o.y <= b.y + 0.001;
  const pieces = [...s.structures.all.values()].filter(inside);
  const machines = [...s.machines.footprints()].filter(
    (m) =>
      !excluded.has(m.type) &&
      m.x >= a.x &&
      m.x <= b.x &&
      m.z >= a.z &&
      m.z <= b.z &&
      inside({ ...m, y: machineGroundY(m, world) }),
  );
  const anchor =
    pieces
      .filter((o) => isDeck(o.type))
      .sort((l, r) => l.y - r.y || Math.hypot(l.x - a.x, l.z - a.z) - Math.hypot(r.x - a.x, r.z - a.z))[0] ??
    pieces[0] ??
    a;
  const offset = (o: { x: number; z: number; rot: number }, y: number) => ({
    dx: o.x - anchor.x,
    dz: o.z - anchor.z,
    dy: y - anchor.y,
    rot: (((o.rot / (Math.PI / 2)) % 4) + 4) % 4,
  });
  const ids = new Map(machines.map((m, i) => [m.id, i]));
  const bp: Blueprint = {
    id: "draft",
    name: t("fieldMore.cmModule"),
    author: s.self.name,
    structures: pieces.map((p) => ({ type: p.type, ...offset(p, p.y) })),
    machines: machines.map((m) => {
      const { type, recipe, filters, standby, reversed, floors, droneMode, channel, logic, text } = m;
      return {
        type,
        ...offset(m, machineGroundY(m, world)),
        recipe: recipe ?? undefined,
        filters,
        outlets: m.outlets,
        limit: m.limit,
        lock: m.lock ?? undefined,
        alarm: m.alarm,
        standby,
        reversed,
        floors,
        droneMode,
        channel,
        ...(logic ? { logic } : {}),
        ...(text ? { text } : {}),
      };
    }),
    belts: [],
    pipes: [],
    cables: [],
  };
  for (const { state: l } of s.belts.laid.values()) {
    const from = ids.get(l.from),
      to = ids.get(l.to);
    if (from !== undefined && to !== undefined)
      bp.belts.push({
        from,
        to,
        fromPort: l.fromPort,
        toPort: l.toPort,
        tier: beltTier(l.tier),
        style: l.style ?? "curve",
      });
  }
  for (const { state: l } of s.pipes.laid.values()) {
    const from = ids.get(l.a),
      to = ids.get(l.b);
    if (from !== undefined && to !== undefined)
      bp.pipes.push({
        aSlot: l.aSlot,
        bSlot: l.bSlot,
        ...(l.grade ? { grade: l.grade } : {}),
        from,
        to,
        fromPort: 0,
        toPort: 0,
        style: l.style ?? "curve",
      });
  }
  for (const l of s.machines.cableStates()) {
    const a = ids.get(l.a),
      b = ids.get(l.b);
    if (a !== undefined && b !== undefined) bp.cables.push({ a, b });
  }
  return bp;
}
export class CaptureMode {
  readonly group = new THREE.Group();
  private box = new THREE.Mesh(
    new THREE.BoxGeometry(),
    new THREE.MeshBasicMaterial({
      color: 0x30ecff,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  private edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(this.box.geometry),
    new THREE.LineBasicMaterial({ color: 0x50ffff, transparent: true, opacity: 0.95, depthTest: false }),
  );
  // Keep the selection legible from inside the volume, even when the floor hides its base.
  private grid = new THREE.GridHelper(1, 6, 0x70ffff, 0x44eeff);
  private start?: Vec3;
  private until = 0;
  private last?: Vec3;
  private summary = "";
  constructor(private save: (bp: Blueprint) => void) {
    this.grid.material.transparent = true;
    this.grid.material.depthWrite = false;
    this.grid.material.opacity = 0.56;
    this.grid.position.y = -0.495;
    this.grid.visible = false;
    this.edges.material.depthWrite = false;
    this.group.add(this.box, this.edges, this.grid);
  }
  update(s: Session, world: WorldGen, aim: Vec3, click: boolean) {
    const v = corner(aim);
    if (!this.start) {
      this.group.position.set(v.x, v.y + 0.1, v.z);
      this.group.scale.set(0.45, 0.2, 0.45);
      if (click) this.start = v;
      return t("fieldMore.cmCornerA");
    }
    const a = this.start;
    this.grid.visible = true;
    if (!click && this.last?.x === v.x && this.last.z === v.z && performance.now() < this.until) return this.summary;
    this.last = v;
    this.until = performance.now() + 120;
    const dx = bound(v.x - a.x),
      dz = bound(v.z - a.z);
    const lo = { x: a.x + Math.min(0, dx), y: a.y, z: a.z + Math.min(0, dz) };
    const hi = { x: a.x + Math.max(0, dx), y: a.y + LIMIT.height, z: a.z + Math.max(0, dz) };
    this.group.position.set(a.x + dx / 2, a.y + LIMIT.height / 2, a.z + dz / 2);
    this.group.scale.set(Math.abs(dx) || 0.1, LIMIT.height, Math.abs(dz) || 0.1);
    const bp = capture(s, world, lo, hi);
    const count = countPieces(bp);
    this.summary = this.describe(bp, count, dx, dz);
    if (click && count && count <= LIMIT.entities && isBlueprint(bp)) this.save(bp);
    return this.summary;
  }
  private describe(bp: Blueprint, count: number, dx: number, dz: number) {
    if (count > LIMIT.entities) return t("fieldMore.cmMax", { n: count });
    if (count && !isBlueprint(bp)) return t("fieldMore.cmAdjust");
    return t("fieldMore.cmSummary", {
      ...{ w: Math.abs(dx), d: Math.abs(dz), s: bp.structures.length, m: bp.machines.length },
      ...{ b: bp.belts.length, p: bp.pipes.length, c: bp.cables.length },
    });
  }
  dispose() {
    this.grid.dispose();
    this.box.geometry.dispose();
    this.box.material.dispose();
    this.edges.geometry.dispose();
    this.edges.material.dispose();
  }
}
