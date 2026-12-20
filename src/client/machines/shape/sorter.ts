import type { Mesh } from "three";
import type { BeltItem } from "../../../shared/build/beltState";

// Each new item dispatched onto a belt indexes the wheel by one spoke.
// Coalesce bursts so that a blocked sorter never has a queue of animations.
export class Sorter {
  private remaining = 0;
  constructor(private rotor: Mesh) {}
  dispatch(previous: readonly BeltItem[], current: readonly BeltItem[]) {
    const tail = current.at(-1);
    if (!tail || previous.some((item) => item.id === tail.id)) return;
    this.remaining = Math.min(Math.PI / 2, this.remaining + Math.PI / 4);
  }
  preview = false;
  update(dt: number) {
    const step = Math.min(this.remaining, dt * 3.5);
    this.remaining -= step;
    this.rotor.rotation.y += this.preview ? dt * 1.6 : step;
  }
}
