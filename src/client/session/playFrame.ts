import * as THREE from "three";
import { MACHINES } from "../../shared/data/machines";
import { PlayerFlags } from "../../shared/net/protocol";
import type { Input } from "../core/Input";
import { updateQuickKeys } from "../quick/eyedropper";
import { zipPrompt } from "../quick/zipFrame";
import { aimBeltItem, pickPrompt } from "../systems/beltPickup";
import { floodlights } from "../utility/floodlightPool";
import type { Session } from "./Session";
import { stopModes } from "./tools";

/** Machines can be opened from this far beyond their footprint. */
const USE_REACH = 3.2;
const _o = new THREE.Vector3();
const _d = new THREE.Vector3();

/**
 * One frame of the local player's input → systems: the wrist menu (Q) takes the
 * mouse while open; build, wire, belt and pipe modes take clicks while active; otherwise looking at
 * a machine offers E to open it, and the pick mines deposits and fells trees.
 */
export function updatePlay(s: Session, input: Input, camera: THREE.Camera, dt: number, alpha: number) {
  const menu = s.menu;
  if (input.pressed("menu")) {
    if (!stopModes(s)) menu.toggle();
  }
  if (input.pressed("map") && !stopModes(s)) menu.togglePage("map");
  if (input.pressed("tech") && !stopModes(s)) menu.togglePage("tech");
  if (input.pressed("guide") && !stopModes(s)) menu.togglePage("guide");
  s.map.update(dt, s.player.pos.x, s.player.pos.z);
  if (!menu.isOpen) {
    const [dx, dy] = input.consumeLook();
    s.player.look(dx, dy);
    s.anim.addLook(dx, dy);
    // F turns a lift while building, and hooks on to or lets go of a cable with the zipline.
    if (input.pressed("inspect") && !s.build.active && !s.zipline.riding && !s.zipline.near) s.anim.inspect();
    if (input.pressed("holster")) s.anim.toggleHolster();
    if (input.pressed("light")) s.flashlight.toggle();
  }
  s.rig.update(dt, alpha);
  camera.getWorldPosition(_o);
  camera.getWorldDirection(_d);
  if (!menu.isOpen) updateQuickKeys(s, input, _o, _d);
  if (!menu.isOpen) s.hotbar.update(input, s.inventory);
  if (!menu.isOpen) {
    if (s.build.active) {
      s.build.update(input, dt);
      s.interaction.prompt = s.build.prompt;
    } else if (s.wire.active) {
      s.wire.update(input, dt);
      s.interaction.prompt = s.wire.prompt;
    } else if (s.laying.active) {
      s.laying.update(input, dt);
      s.interaction.prompt = s.laying.prompt;
    } else if (s.piping.active) {
      s.piping.update(input, dt);
      s.interaction.prompt = s.piping.prompt;
    } else if (s.raising.active) {
      s.raising.update(input, dt);
      s.interaction.prompt = s.raising.prompt;
    } else if (s.railway.mode.active) {
      s.railway.mode.update(input, dt);
      s.interaction.prompt = s.railway.mode.prompt;
    } else {
      const aboard = s.railway.ride.riding;
      const busy = s.zipline.riding || aboard;
      // A locomotive under the crosshair takes E before the station around it.
      const board = busy ? null : s.railway.ride.offer(s.railway.trains.aim(_o, _d, USE_REACH + 4), input);
      const m = busy || board ? null : s.machines.aim(_o, _d, USE_REACH + 2);
      const zip = m || board ? null : zipPrompt(s, input, _o, _d);
      // Machines keep E; past them, an item riding a belt can be picked off it.
      const pick = m || board || zip || busy ? null : aimBeltItem(s.belts, _o, _d);
      if (aboard) s.interaction.prompt = { key: "E", label: "Bajar del tren · ESPACIO" };
      else if (board) s.interaction.prompt = board;
      else if (m) {
        s.interaction.prompt = { key: "E", label: `Abrir ${MACHINES[m.type].name}` };
        if (input.pressed("interact")) menu.openMachine(m.id);
      } else if (zip) s.interaction.prompt = zip;
      else if (pick) {
        s.interaction.prompt = pickPrompt(pick);
        if (input.pressed("interact")) {
          s.net.send({ t: "belt_take", id: pick.belt, itemId: pick.id });
          s.interaction.grab();
        }
      } else s.interaction.update(input);
      if (!busy) s.mining.update(input);
    }
    s.marks.update(input, dt, !s.laying.active && !s.piping.active && !s.build.usesT);
  } else {
    s.interaction.prompt = null;
    s.marks.update(input, dt);
  }
  s.scanner.update(input, dt, !menu.isOpen);
  s.cores.update(dt, s.player.pos);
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

/** What the local player is doing, as the flags of the state sent to the server. */
export function netFlags(s: Session): number {
  const p = s.player;
  let f = 0;
  if (p.grounded) f |= PlayerFlags.Grounded;
  if (p.crouching) f |= PlayerFlags.Crouching;
  if (p.sprinting) f |= PlayerFlags.Sprinting;
  if (s.mining.active || s.anim.swinging) f |= PlayerFlags.Mining;
  if (s.anim.holstered) f |= PlayerFlags.Holstered;
  if (s.jetpack.thrusting) f |= PlayerFlags.Thrusting;
  return f;
}
