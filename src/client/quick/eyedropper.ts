import type * as THREE from "three";
import { rayToCable } from "../../shared/cables/catenary";
import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { BELT_ITEM, beltTier } from "../../shared/data/ports";
import { STRUCTURES } from "../../shared/data/structures";
import { pipeItem } from "../../shared/hydraulics/lines";
import { t } from "../../shared/i18n/t";
import type { Input } from "../core/Input";
import type { Session } from "../session/Session";
import { stopModes } from "../session/tools";
import { useConfig } from "./machineConfig";

/** The eyedropper reaches this far. */
const PICK_REACH = 14;
/** SHIFT+C / SHIFT+V work on machines this close (as E does). */
const USE_REACH = 5.2;

/** What the crosshair picked: the item to build more of and the mode that builds it. */
type Pick = { item: ItemId; start: () => void };

/**
 * Middle click (eyedropper): build more of what the crosshair is on. A machine or a building piece starts placing
 * the same kit; a belt starts laying the same tier (plain, Mk2 or conduit); a pipe or a cable starts running one. Without that
 * item in the inventory it only says so. Also SHIFT+C / SHIFT+V: copy and paste a machine's settings without opening
 * its page.
 */
export function updateQuickKeys(s: Session, input: Input, o: THREE.Vector3, d: THREE.Vector3) {
  if (input.pressed("copyConfig") || input.pressed("pasteConfig")) {
    const m = s.machines.aim(o, d, USE_REACH);
    if (!m) s.toast(t("prompts.aimMachine"), "#ffc04a");
    else s.toast(...useConfig(input.pressed("copyConfig") ? "copy" : "paste", m, (msg) => s.net.send(msg)));
  }
  if (!input.pressed("pick")) return;
  const pick = picked(s, o, d);
  if (!pick) return;
  if ((s.inventory[pick.item] ?? 0) <= 0) {
    s.toast(t("prompts.noStock", { name: ITEMS[pick.item].name }), "#ff8a50");
    return;
  }
  stopModes(s);
  pick.start();
}

function picked(s: Session, o: THREE.Vector3, d: THREE.Vector3): Pick | null {
  const machine = s.machines.aimHit(o, d, PICK_REACH);
  let cable: { t: number } | null = null;
  for (const c of s.machines.zipCables()) {
    const h = rayToCable(o, d, c.pa, c.pb, PICK_REACH, 0.45, c.profile);
    if (h && (!cable || h.t < cable.t)) cable = h;
  }
  // A cable runs into its machine's port: the machine wins unless the cable is clearly in front of it.
  if (cable && (!machine || cable.t < machine.t - 1.5)) return { item: "cable", start: () => s.wire.start(null) };
  if (machine) {
    const type = machine.machine.type;
    if (type === "support") return { item: "belt", start: () => s.laying.start(null, null, 1) };
    if (type === "pipe_support") return { item: "pipe", start: () => s.piping.start(null) };
    const item = MACHINES[type].item;
    return { item, start: () => s.build.start(item) };
  }
  const belt = s.belts.aim(o, d, PICK_REACH);
  if (belt) {
    const tier = beltTier(belt.tier);
    return { item: BELT_ITEM[tier], start: () => s.laying.start(null, null, tier) };
  }
  const line = s.pipes.aim(o, d, PICK_REACH);
  if (line) return { item: pipeItem(line.grade), start: () => s.piping.start(null, line.grade) };
  const piece = s.structures.aim(o, d, PICK_REACH);
  if (piece) {
    const item = STRUCTURES[piece.piece.type].item;
    return { item, start: () => s.raising.start(item) };
  }
  return null;
}
