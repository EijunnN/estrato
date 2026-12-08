import type * as THREE from "three";
import { ITEMS } from "../../shared/data/items";
import { RECIPE_BY_ID } from "../../shared/data/recipes";
import type { Inventory, PlayerInfo } from "../../shared/net/protocol";
import type { Audio } from "../audio/Audio";
import type { HoloMenu } from "../holo/HoloMenu";
import type { HoloAction } from "../holo/pages/context";
import { Machines } from "../machines/Machines";
import { RemoteGhosts } from "../machines/RemoteGhosts";
import type { NetClient } from "../net/NetClient";
import type { PlayerController } from "../player/PlayerController";
import { BuildMode } from "../systems/BuildMode";
import { Marks } from "../systems/Marks";
import { TreeFelling } from "../systems/TreeFelling";
import type { WorldScene } from "../world/WorldScene";

/** What players build and leave in the world: machines, build previews, pings, felled trees. */
export interface Tools {
  machines: Machines;
  ghosts: RemoteGhosts;
  build: BuildMode;
  marks: Marks;
  felling: TreeFelling;
}

export interface ToolDeps {
  stage: THREE.Scene;
  camera: THREE.Camera;
  scene: WorldScene;
  player: PlayerController;
  net: NetClient;
  audio: Audio;
  inventory: () => Inventory;
  who: (id: number) => PlayerInfo | undefined;
}

export function createTools(d: ToolDeps): Tools {
  const { scene, net, audio } = d;
  const machines = new Machines(scene.ground, scene.colliders, scene.nodes);
  const ghosts = new RemoteGhosts(scene.ground, d.who);
  const build = new BuildMode(
    d.camera,
    scene.world,
    scene.ground,
    machines,
    scene.vegetation,
    d.player,
    net,
    audio,
    d.inventory,
  );
  const marks = new Marks(d.camera, scene.ground, net, audio);
  const felling = new TreeFelling(scene.vegetation, scene.particles, audio);
  d.stage.add(machines.group, ghosts.group, build.group, marks.group, felling.group);
  return { machines, ghosts, build, marks, felling };
}

/** Carry out a wrist-menu action (most go to the server; "place" starts build mode here). */
export function holoActionHandler(menu: HoloMenu, net: NetClient, build: BuildMode) {
  return (a: NonNullable<HoloAction>) => {
    if (a.t === "place") {
      menu.close();
      build.start(a.item);
      return;
    }
    net.send(a);
    if (a.t === "cancel") menu.say("Trabajo cancelado: materiales devueltos", "#ffc04a");
    else if (a.t === "machine" && a.op === "dismantle") menu.close();
    else if (a.t === "craft") {
      const r = RECIPE_BY_ID.get(a.recipe);
      if (r) menu.say(`En cola: ${ITEMS[r.output].name} ×${a.count}`);
    }
  };
}
