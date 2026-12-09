import { STACK } from "../../shared/stacking/stacks";
import type { Input } from "../core/Input";

/** How to change it, for the prompts. */
export const HEIGHT_HINT = "Shift+Rueda / RePág·AvPág: altura";

/**
 * The height a new belt or pipe support goes up to while laying (stacking/stacks.ts): Shift + wheel or Page Up /
 * Page Down, 0..10 m in steps of 2 m. Shown in the prompt as "+4 m".
 */
export class SupportHeight {
  rise = 0;

  /** Read the keys; true when the height changed. */
  update(input: Input): boolean {
    let step = (input.pressed("raise") ? 1 : 0) - (input.pressed("lower") ? 1 : 0);
    if (input.down("sprint")) step -= Math.sign(input.consumeWheel()); // wheel up: higher
    const next = Math.max(0, Math.min(STACK.MAX_RISE, this.rise + Math.sign(step) * STACK.STEP));
    const changed = next !== this.rise;
    this.rise = next;
    return changed;
  }

  /** "+4 m" (nothing on the ground). */
  get label(): string {
    return this.rise > 0 ? `+${this.rise} m` : "";
  }
}

/** What a support target says about its height: "Apilar soporte (+2 m)", "Soporte a +4 m" or "Soporte". */
export function supportWord(t: { rise: number; on?: number }): string {
  if (t.on !== undefined) return `Apilar soporte +2 m (nivel ${t.rise / 2 + 1}: +${t.rise} m)`;
  return t.rise > 0 ? `Soporte a +${t.rise} m` : "Soporte";
}
