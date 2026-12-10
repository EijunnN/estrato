import * as THREE from "three";
import type { ItemId } from "../../shared/data/items";
import { MACHINE_FOR_ITEM, MACHINES, type MachineType } from "../../shared/data/machines";
import type { GhostState, PlayerInfo } from "../../shared/net/protocol";
import { machineGroundY } from "../../shared/rules/placement";
import { damp } from "../../shared/util/math";
import { createHoloMaterial } from "../holo/holoMaterial";
import { disposeSprite, textSprite } from "../render/textSprite";
import type { Ground } from "../world/streaming/Ground";
import { MachineView } from "./MachineView";

/** What a preview draws (a MachineView in the game; tests pass a bare stand-in). */
type GhostView = Pick<MachineView, "group" | "apply" | "dispose">;
const machineView = (type: MachineType, material: THREE.Material): GhostView =>
  new MachineView(type, material, material);

interface Ghost {
  item: ItemId;
  view: GhostView;
  material: THREE.ShaderMaterial;
  label: THREE.Sprite;
  target: THREE.Vector3;
  rot: number;
  ok: boolean;
  hue: number;
  /** When it was last updated (the menu's clock, s). */
  seen: number;
}

const BAD = new THREE.Color("#ff5040");
/** A preview not updated for this long is gone (its builder sends one every 0.1 s while building). */
export const GHOST_TTL = 1.5;

/**
 * Teammates' build previews: the machine they are about to place, drawn as a
 * hologram in their suit color (red where it can't go) with their name over it,
 * so everyone can say "no, move it there". One that stops being updated (a lost clear, a closed tab) fades out
 * after GHOST_TTL instead of staying frozen in the world.
 */
export class RemoteGhosts {
  readonly group = new THREE.Group();
  private readonly ghosts = new Map<number, Ghost>();
  private time = 0;

  constructor(
    private readonly ground: Ground,
    private readonly who: (id: number) => PlayerInfo | undefined,
    private readonly makeView = machineView,
  ) {}

  set(player: number, g: GhostState) {
    const info = this.who(player);
    const type = g.item ? MACHINE_FOR_ITEM[g.item] : undefined;
    let ghost = this.ghosts.get(player);
    if (!info || !g.item || !type) return this.remove(player);
    if (ghost && ghost.item !== g.item) {
      this.remove(player);
      ghost = undefined;
    }
    const y = machineGroundY({ type, x: g.x, z: g.z, y: g.y }, this.ground);
    if (!ghost) {
      const color = new THREE.Color().setHSL(info.hue / 360, 0.9, 0.6);
      const material = createHoloMaterial(color, { opacity: 0.9 });
      const view = this.makeView(type, material);
      const label = textSprite(`${info.name} · ${MACHINES[type].name}`, `hsl(${info.hue} 90% 62%)`);
      label.position.y = MACHINES[type].height + 0.8;
      view.group.add(label);
      view.group.position.set(g.x, y, g.z);
      this.group.add(view.group);
      const hue = info.hue;
      ghost = { item: g.item, view, material, label, target: new THREE.Vector3(), rot: g.rot, ok: g.ok, hue, seen: 0 };
      this.ghosts.set(player, ghost);
    }
    ghost.target.set(g.x, y, g.z);
    ghost.rot = g.rot;
    ghost.ok = g.ok;
    ghost.seen = this.time;
  }

  /** Is `player`'s preview showing? */
  has(player: number) {
    return this.ghosts.has(player);
  }

  remove(player: number) {
    const g = this.ghosts.get(player);
    if (!g) return;
    this.group.remove(g.view.group);
    g.view.dispose();
    g.material.dispose();
    disposeSprite(g.label);
    this.ghosts.delete(player);
  }

  update(dt: number) {
    this.time += dt;
    for (const [player, g] of this.ghosts) {
      if (this.time - g.seen > GHOST_TTL) {
        this.remove(player);
        continue;
      }
      const grp = g.view.group;
      grp.position.x = damp(grp.position.x, g.target.x, 14, dt);
      grp.position.y = damp(grp.position.y, g.target.y, 14, dt);
      grp.position.z = damp(grp.position.z, g.target.z, 14, dt);
      grp.rotation.y = damp(grp.rotation.y, g.rot, 14, dt);
      const u = g.material.uniforms;
      u.uTime!.value = this.time;
      (u.uColor!.value as THREE.Color).setHSL(g.hue / 360, 0.9, 0.6);
      if (!g.ok) (u.uColor!.value as THREE.Color).lerp(BAD, 0.75);
      g.view.apply({ working: true, powered: true, fill: 0.5, load: 0.5 }, dt);
    }
  }
}
