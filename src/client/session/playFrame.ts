import * as THREE from "three";
import { machineRole } from "../../shared/codex/machineRoles";
import { diagnosis } from "../../shared/control/status";
import { MACHINES } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import { PlayerFlags } from "../../shared/net/protocol";
import type { Input } from "../core/Input";
import { updateQuickKeys } from "../quick/eyedropper";
import { zipPrompt } from "../quick/zipFrame";
import { aimBeltItem, pickPrompt } from "../systems/beltPickup";
import type { InteractPrompt } from "../systems/Interaction";
import { floodlights } from "../utility/floodlightPool";
import type { Session } from "./Session";
import { stopModes } from "./tools";

/** Machines can be opened from this far beyond their footprint. */
const USE_REACH = 3.2;
const _o = new THREE.Vector3();
const _d = new THREE.Vector3();

export function updatePlay(s: Session, input: Input, camera: THREE.Camera, dt: number, alpha: number) {
  const menu = s.menu;
  if (
    input.pressed("escape") ||
    (!input.locked && (s.build.nudge.locked || s.raising.nudge.locked || s.blueprints.locked || s.salvage.active))
  )
    stopModes(s);
  if (input.pressed("menu")) {
    if (!stopModes(s)) menu.toggle();
  }
  if (input.pressed("blueprints")) {
    stopModes(s);
    menu.togglePage("blueprints");
  }
  if (input.pressed("map") && !stopModes(s)) menu.togglePage("map");
  if (input.pressed("tech") && !stopModes(s)) menu.togglePage("tech");
  if (input.pressed("guide") && !stopModes(s)) menu.togglePage("guide");
  s.map.update(dt, s.player.pos.x, s.player.pos.z);
  if (!menu.isOpen && !s.rovers.driving) {
    const [dx, dy] = input.consumeLook();
    s.player.look(dx, dy);
    s.anim.addLook(dx, dy);
    // F turns a lift while building, and hooks on to or lets go of a cable with the zipline.
    const busy = s.build.active || s.salvage.active || s.blueprints.active || s.zipline.riding || s.zipline.near;
    if (input.pressed("inspect") && !busy) s.anim.inspect();
    if (input.pressed("holster") && !s.build.active && !s.raising.active && !s.blueprints.active)
      s.anim.toggleHolster();
    if (input.pressed("light")) s.flashlight.toggle();
  }
  s.rig.update(dt, alpha);
  s.rovers.update(input, dt, menu);
  s.viewModel.root.visible = !s.rovers.driving || menu.isOpen;
  camera.getWorldPosition(_o);
  camera.getWorldDirection(_d);
  if (!menu.isOpen && !s.blueprints.active && !s.rovers.driving) updateQuickKeys(s, input, _o, _d);
  if (!menu.isOpen && !s.blueprints.active && !s.rovers.driving) s.hotbar.update(input, s.inventory);
  if ((s.build.active || s.raising.active) && input.pressed("interact") && !menu.isOpen) {
    const open = s.machines.aim(_o, _d, USE_REACH + 2);
    if (open) {
      stopModes(s);
      menu.openMachine(open.id);
    }
  }
  const hold = s.salvage.hold;
  hold.frame();
  if (!menu.isOpen) {
    if (s.rovers.driving) s.interaction.prompt = null;
    else if (s.salvage.active) s.interaction.prompt = s.salvage.update(s, input, _o, _d);
    else if (s.rovers.active) s.interaction.prompt = s.rovers.place(input);
    else if (s.blueprints.active) s.interaction.prompt = s.blueprints.update(s, input);
    else if (s.build.active) {
      s.build.update(input, dt);
      s.interaction.prompt = s.build.prompt;
    } else if (s.wire.active) lay(s, s.wire, input, dt);
    else if (s.laying.active) lay(s, s.laying, input, dt);
    else if (s.piping.active) lay(s, s.piping, input, dt);
    else if (s.raising.active) {
      s.raising.update(input, dt);
      s.interaction.prompt = s.raising.prompt;
    } else if (s.railway.mode.active) lay(s, s.railway.mode, input, dt);
    else {
      const aboard = s.railway.ride.riding;
      const busy = s.zipline.riding || aboard;
      // A locomotive under the crosshair takes E before the station around it.
      const board = busy
        ? null
        : (s.rovers.offer(_o, _d, input, menu) ??
          s.railway.ride.offer(s.railway.trains.aim(_o, _d, USE_REACH + 4), input));
      const m = busy || board ? null : s.machines.aim(_o, _d, USE_REACH + 2);
      const zip = m || board ? null : zipPrompt(s, input, _o, _d);
      // Machines keep E; past them, an item riding a belt can be picked off it.
      const pick = m || board || zip || busy ? null : aimBeltItem(s.belts, _o, _d);
      const single = busy || board || s.salvage.waiting ? undefined : hold.update(s, input, _o, _d);
      if (single) s.interaction.prompt = single;
      else if (!busy && !board && !s.salvage.waiting && input.pressed("dismantle")) {
        s.salvage.start();
        s.interaction.prompt = { key: "X", label: t("prompts.massDismantle") };
      } else if (aboard) s.interaction.prompt = { key: "E", label: t("prompts.leaveTrain") };
      else if (board) s.interaction.prompt = board;
      else if (m) {
        s.interaction.prompt = {
          key: "E",
          subtitle: diagnosis(m) ?? machineRole(m.type),
          label: t("prompts.open", { name: MACHINES[m.type].name }),
        };
        if (input.pressed("interact")) menu.openMachine(m.id);
      } else if (zip) s.interaction.prompt = zip;
      else if (pick) {
        s.interaction.prompt = pickPrompt(pick);
        if (input.pressed("interact")) {
          s.net.send({ t: "belt_take", id: pick.belt, itemId: pick.id });
          s.interaction.grab();
        }
      } else {
        const wreck = s.frontier.offer(_o, _d, s, input.pressed("interact"));
        if (wreck) s.interaction.prompt = wreck;
        else s.interaction.update(input);
      }
      if (!busy && !board) s.mining.update(input);
      if (s.anim.holstered && input.down("primary"))
        s.interaction.prompt ??= { key: "H", label: t("prompts.drawTool") };
    }
    s.marks.update(input, dt, !s.laying.active && !s.piping.active && !s.build.usesT);
  } else {
    s.interaction.prompt = null;
    s.marks.update(input, dt);
  }
  if (s.interaction.prompt?.progress === undefined) hold.cancel();
  input.nudging = s.build.nudge.locked || s.raising.nudge.locked || s.blueprints.locked;
  input.sweeping = s.salvage.active;
  s.scanner.update(input, dt, !menu.isOpen);
  s.cores.update(dt, s.player.pos);
  s.frontier.update(dt, s);
  camera.getWorldPosition(_o);
  s.machines.update(dt, s.tech, _o);
  floodlights.update(_o);
  s.legs.update(dt);
  s.smoke.update(dt, _o);
  s.machineAudio.update(dt, _o);
  s.ambience.update(dt, _o);
  s.drones.update(dt, _o);
  s.railway.update(dt, _o);
  s.belts.update(dt);
  s.pipes.update(dt);
  s.structures.update(s.player.pos);
  s.ghosts.update(dt);
  s.felling.update(dt);
  s.flashlight.update(dt);
  s.thruster.update(dt, s.jetpack.thrusting);
  s.zipFx.update(s, dt);
}

/** A mode that lays cable, belt, pipe or track span by span. */
interface LayingMode {
  readonly active: boolean;
  readonly midSpan: boolean;
  readonly prompt: InteractPrompt | null;
  update(input: Input, dt: number): void;
}

/**
 * One frame of a laying mode. Before its first end is picked, a machine under the crosshair can still be opened: E
 * leaves the mode and opens it, and the hint says so (unless E already takes up the belt, pipe or rail aimed at).
 */
function lay(s: Session, mode: LayingMode, input: Input, dt: number) {
  mode.update(input, dt);
  const prompt = mode.prompt;
  s.interaction.prompt = prompt;
  if (!mode.active || mode.midSpan || prompt?.key === "E") return;
  const m = s.machines.aim(_o, _d, USE_REACH + 2);
  if (!m) return;
  const exit = prompt?.label.includes(t("prompts.rClick")) ? "" : t("prompts.exitHint");
  s.interaction.prompt = prompt
    ? { ...prompt, subtitle: diagnosis(m) ?? machineRole(m.type), label: `${prompt.label}${t("prompts.eOpen")}${exit}` }
    : {
        key: "E",
        subtitle: diagnosis(m) ?? machineRole(m.type),
        label: `${t("prompts.open", { name: MACHINES[m.type].name })}${exit}`,
      };
  if (!input.pressed("interact")) return;
  stopModes(s);
  s.menu.openMachine(m.id);
}

/** What the local player is doing, as the flags of the state sent to the server. */
export function netFlags(s: Session): number {
  const p = s.player;
  let f = 0;
  if (p.grounded) f |= PlayerFlags.Grounded;
  if (p.crouching) f |= PlayerFlags.Crouching;
  if (p.sprinting) f |= PlayerFlags.Sprinting;
  if (s.mining.active || s.anim.swinging) f |= PlayerFlags.Mining;
  if (s.anim.holstered) f |= PlayerFlags.Holstered;
  if (s.jetpack.thrusting || s.jetpack.hover.on) f |= PlayerFlags.Thrusting;
  if (s.menu.isOpen) f |= PlayerFlags.Menu;
  if (s.zipline.riding) f |= PlayerFlags.Zipline;
  return f;
}
