import * as THREE from "three";
import { MACHINES } from "../../shared/data/machines";
import type { Input } from "../core/Input";
import type { Session } from "./Session";

/** Machines can be opened from this far beyond their footprint. */
const USE_REACH = 3.2;
const _o = new THREE.Vector3();
const _d = new THREE.Vector3();

/**
 * One frame of the local player's input → systems: the wrist menu (Q) takes the
 * mouse while open; build and wire modes take clicks while active; otherwise looking at
 * a machine offers E to open it, and the pick mines deposits and fells trees.
 */
export function updatePlay(s: Session, input: Input, camera: THREE.Camera, dt: number, alpha: number) {
  const menu = s.menu;
  if (input.pressed("menu")) {
    if (s.build.active) s.build.stop();
    else if (s.wire.active) s.wire.stop();
    else menu.toggle();
  }
  if (!menu.isOpen) {
    const [dx, dy] = input.consumeLook();
    s.player.look(dx, dy);
    s.anim.addLook(dx, dy);
    if (input.pressed("inspect")) s.anim.inspect();
    if (input.pressed("holster")) s.anim.toggleHolster();
  }
  s.rig.update(dt, alpha);
  if (!menu.isOpen) {
    if (s.build.active) {
      s.build.update(input, dt);
      s.interaction.prompt = s.build.prompt;
    } else if (s.wire.active) {
      s.wire.update(input, dt);
      s.interaction.prompt = s.wire.prompt;
    } else {
      camera.getWorldPosition(_o);
      camera.getWorldDirection(_d);
      const m = s.machines.aim(_o, _d, USE_REACH + 2);
      if (m) {
        s.interaction.prompt = { key: "E", label: `Abrir ${MACHINES[m.type].name}` };
        if (input.pressed("interact")) menu.openMachine(m.id);
      } else s.interaction.update(input);
      s.mining.update(input);
    }
    s.marks.update(input, dt);
  } else {
    s.interaction.prompt = null;
    s.marks.update(input, dt);
  }
  s.machines.update(dt);
  s.ghosts.update(dt);
  s.felling.update(dt);
}
