import { compatible } from "../../shared/build/swap";
import { isUpright, type StructureState } from "../../shared/data/structures";
import { t } from "../../shared/i18n/t";
import { type StructureQuery, snapStructure } from "../../shared/rules/structures";
import type { WorldGen } from "../../shared/world/worldgen";
import type { Input } from "../core/Input";
import { Nudge } from "./nudge";

export class StructureLock extends Nudge {
  private original?: StructureState;
  private turn = 0;
  private down = false;
  stairHint() {
    return t(this.down ? "prompts.stairDown" : "prompts.stairUp");
  }
  override reset() {
    super.reset();
    this.original = undefined;
    this.down = false;
  }
  resolve(
    world: WorldGen,
    input: Input,
    yaw: number,
    row: boolean,
    hit: StructureState | undefined,
    q: StructureQuery,
  ) {
    const { type } = q;
    if (type === "stairs" && !this.locked) {
      if (input.pressed("lower")) this.down = true;
      if (input.pressed("raise")) this.down = false;
    }
    const list = [...q.structures];
    const machines = [...q.machines];
    const snap = (pos: { x: number; y: number; z: number }, rot: number, exact = false) =>
      snapStructure(world, {
        ...q,
        x: pos.x,
        y: pos.y,
        z: pos.z,
        rot,
        exact,
        stairDown: exact ? undefined : this.down,
        structures: list,
        machines,
      });

    const target = !row && hit && compatible(hit.type, type) ? hit : undefined;
    const live = () => (target ? { ...target, ok: true as const } : snap(q, q.rot));
    if (row) return { p: live(), swap: undefined, aim: q };
    const toggle = input.pressed("holster");
    if (!this.locked && !toggle) return { p: live(), swap: target, aim: q };
    if (this.locked && toggle) {
      super.reset();
      this.original = undefined;
      return { p: live(), swap: target, aim: q };
    }
    const initial = this.locked ? undefined : live();
    if (initial) {
      this.original = target;
      this.turn = initial.rot - q.rot;
    }
    const pos = this.update(input, yaw, initial ?? q, isUpright(type) ? 4 : 8, true);
    const rot = this.turn + q.rot;
    const swap =
      this.original &&
      list.find(
        (s) =>
          s.id === this.original?.id && compatible(s.type, type) && s.x === pos.x && s.z === pos.z && s.y === pos.y,
      );
    const p = swap ? { ...swap, ok: true as const } : snap(pos, rot, true);
    return { p, swap, aim: { ...pos, rot } };
  }
}
