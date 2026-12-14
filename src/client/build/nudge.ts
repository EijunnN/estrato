import * as T from "three";
import { nextVariant } from "../../shared/build/families";
import { ITEMS, type ItemId } from "../../shared/data/items";
import { t } from "../../shared/i18n/t";
import type { Inventory } from "../../shared/net/protocol";
import type { Vec3 } from "../../shared/rules/beltCurve";
import type { Input } from "../core/Input";
export function nudge(yaw: number, forward: number, right: number, step = 1) {
  const angle = (Math.round(yaw / (Math.PI / 2)) * Math.PI) / 2;
  const c = Math.round(Math.cos(angle)),
    s = Math.round(Math.sin(angle));
  return { x: (right * c - forward * s) * step, z: (-forward * c - right * s) * step };
}
/** What the prompt says while a position is locked (H). */
export const lockHint = () => t("prompts.nudgeLocked");
const ring = new T.RingGeometry(1.46, 1.52, 4, 1, Math.PI / 4);
export class Nudge {
  private point?: Vec3;
  private pulse = new T.Mesh(
    ring,
    new T.MeshBasicMaterial({
      color: 0x50ffff,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  private change = "";
  private until = 0;
  constructor(parent: T.Group) {
    this.pulse.visible = false;
    this.pulse.rotation.x = -Math.PI / 2;
    this.pulse.renderOrder = 15;
    parent.add(this.pulse);
  }
  get locked() {
    return !!this.point;
  }
  get hint() {
    return performance.now() < this.until ? this.change : this.locked ? lockHint() : t("prompts.nudgeLock");
  }
  variant(input: Input, item: ItemId, inv: Inventory) {
    const next = nextVariant(item, inv);
    if (!input.pressed("interact") || !next) return null;
    this.change = t("prompts.nudgeVariant", { a: ITEMS[item].short, b: ITEMS[next].short });
    this.until = performance.now() + 1400;
    return next;
  }
  reset() {
    this.point = undefined;
    this.pulse.visible = false;
    this.until = 0;
  }
  dispose() {
    this.pulse.material.dispose();
    this.pulse.removeFromParent();
  }
  update(input: Input, yaw: number, aim: Vec3, grid = 1, vertical = false) {
    if (input.pressed("holster")) this.point = this.point ? undefined : { x: aim.x, y: aim.y, z: aim.z };
    this.pulse.visible = this.locked;
    if (!this.point) return aim;
    const f = +input.pressed("nudgeFwd") - +input.pressed("nudgeBack");
    const r = +input.pressed("nudgeRight") - +input.pressed("nudgeLeft");
    const delta = nudge(yaw, f, r, grid * (input.down("sprint") ? 0.5 : 1));
    const p = this.point;
    p.x += delta.x;
    p.z += delta.z;
    if (vertical) p.y += 4 * (+input.pressed("raise") - +input.pressed("lower"));
    this.show(p);
    return { ...p };
  }
  show(p: Vec3) {
    this.pulse.position.set(p.x, p.y + 0.09, p.z);
    this.pulse.material.opacity = 0.68 + 0.28 * Math.sin(performance.now() * 0.005);
  }
}
