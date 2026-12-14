import type * as THREE from "three";
import { ITEMS, type ItemId } from "../../shared/data/items";
import { t } from "../../shared/i18n/t";
import { pointAt } from "../../shared/rules/beltCurve";
import type { Belts } from "../belts/Belts";
import type { InteractPrompt } from "./Interaction";

/** Items are picked off belts from this far (m; the server allows a little more). */
export const PICK_BELT_REACH = 6;

const _p = { x: 0, y: 0, z: 0 };
const _t = { x: 0, y: 0, z: 1 };

/** An item riding a belt, as aimed at. */
export interface BeltPick {
  belt: number;
  id: number;
  item: ItemId;
}

/**
 * The item on a belt under the crosshair (within PICK_BELT_REACH): of the belt the ray meets, the item shown nearest
 * the point it is aimed at. Null when no loaded belt is aimed at.
 */
export function aimBeltItem(belts: Belts, o: THREE.Vector3, d: THREE.Vector3): BeltPick | null {
  const b = belts.aim(o, d, PICK_BELT_REACH);
  const laid = b && belts.laid.get(b.id);
  if (!b || !laid || !b.items.length) return null;
  const shown = belts.items.positions(b.id);
  let best: BeltPick | null = null;
  let miss = Number.POSITIVE_INFINITY;
  for (const it of b.items) {
    const at = shown.get(it.id) ?? it.d;
    pointAt(laid.path, (at / Math.max(1e-6, b.length)) * laid.path.length, _p, _t);
    const t = Math.max(0, (_p.x - o.x) * d.x + (_p.y - o.y) * d.y + (_p.z - o.z) * d.z);
    const off = Math.hypot(o.x + d.x * t - _p.x, o.y + d.y * t - _p.y, o.z + d.z * t - _p.z);
    if (off < miss) {
      miss = off;
      best = { belt: b.id, id: it.id, item: it.item };
    }
  }
  return best;
}

/** The prompt for an aimed belt item. */
export const pickPrompt = (pick: BeltPick): InteractPrompt => ({
  key: "E",
  label: t("prompts.pick", { name: ITEMS[pick.item].name }),
});
