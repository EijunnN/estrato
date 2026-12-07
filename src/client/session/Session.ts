import type * as THREE from "three";
import type { Inventory, PlayerInfo, ServerMsg } from "../../shared/net/protocol";
import type { Audio } from "../audio/Audio";
import type { NetClient } from "../net/NetClient";
import { CameraRig } from "../player/CameraRig";
import { PlayerController } from "../player/PlayerController";
import { ViewModel } from "../player/viewmodel/ViewModel";
import { ViewModelAnimator } from "../player/viewmodel/ViewModelAnimator";
import { Interaction } from "../systems/Interaction";
import { MiningSystem } from "../systems/MiningSystem";
import type { WorldScene } from "../world/WorldScene";

export type Welcome = Extract<ServerMsg, { t: "welcome" }>;

/** Everything that only exists once the local player has joined a room. */
export interface Session {
  net: NetClient;
  self: PlayerInfo;
  room: string;
  player: PlayerController;
  rig: CameraRig;
  viewModel: ViewModel;
  anim: ViewModelAnimator;
  mining: MiningSystem;
  interaction: Interaction;
  inventory: Inventory;
}

export interface SessionDeps {
  camera: THREE.PerspectiveCamera;
  scene: WorldScene;
  audio: Audio;
  net: NetClient;
  welcome: Welcome;
  name: string;
  hue: number;
  fov: number;
}

/** Spawn the local player (facing the starter ore field) with its first-person rig and systems. */
export function createSession(d: SessionDeps): Session {
  const { camera, scene, audio, net, welcome: w } = d;
  for (const [id, amount] of w.nodes) scene.nodes.setAmount(id, amount);
  for (const id of w.taken) scene.vegetation.taken.add(id);
  scene.vegetation.markBranchesDirty();

  // Rig/animator are created after the controller but referenced by its callbacks.
  const late: { rig?: CameraRig; anim?: ViewModelAnimator } = {};
  const player = new PlayerController(scene.ground, scene.colliders, {
    onJump: () => {
      late.rig?.onJump();
      late.anim?.onJump();
      audio.jump();
    },
    onLand: (impact) => {
      late.rig?.onLand(impact);
      late.anim?.onLand(impact);
      if (impact > 2) audio.land(impact);
    },
    onStep: (_foot, k) => (player.waterDepth > 0.05 ? audio.splash(k) : audio.footstep(k)),
  });

  const a = Math.random() * Math.PI * 2;
  const sx = Math.cos(a) * 3;
  const sz = Math.sin(a) * 3;
  const first = scene.world.depositsNear(0, 0, 60)[0];
  player.spawn(sx, sz, first ? Math.atan2(-(first.x - sx), -(first.z - sz)) : 0);

  const rig = new CameraRig(camera, player);
  rig.baseFov = d.fov;
  const viewModel = new ViewModel(d.hue);
  camera.add(viewModel.root);
  const anim = new ViewModelAnimator(viewModel, player);
  late.rig = rig;
  late.anim = anim;

  const mining = new MiningSystem(camera, scene.nodes, scene.ground, anim, rig, scene.particles, audio, net);
  const interaction = new Interaction(camera, player, scene.vegetation, anim, audio, net);
  const self = { id: w.id, name: d.name, hue: d.hue };
  return { net, self, room: w.room, player, rig, viewModel, anim, mining, interaction, inventory: w.inventory };
}
