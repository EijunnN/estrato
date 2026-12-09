import type * as THREE from "three";
import { HEALTH } from "../../shared/data/constants";
import type { TechState } from "../../shared/data/tech";
import type { GearState, HealthState, Inventory, PlayerInfo, QueueState, ServerMsg } from "../../shared/net/protocol";
import type { Audio } from "../audio/Audio";
import { Thruster } from "../audio/thruster";
import type { Input } from "../core/Input";
import { HoloMenu } from "../holo/HoloMenu";
import { localDiscoveryStore } from "../holo/map/Discovery";
import { MapSource } from "../holo/map/MapSource";
import type { NetClient } from "../net/NetClient";
import { CameraRig } from "../player/CameraRig";
import { Flashlight } from "../player/Flashlight";
import { Jetpack } from "../player/Jetpack";
import { PlayerController } from "../player/PlayerController";
import { ViewModel } from "../player/viewmodel/ViewModel";
import { ViewModelAnimator } from "../player/viewmodel/ViewModelAnimator";
import type { RemotePlayers } from "../remote/RemotePlayers";
import { Interaction } from "../systems/Interaction";
import { MiningSystem } from "../systems/MiningSystem";
import type { WorldScene } from "../world/WorldScene";
import { createTools, holoActionHandler, type Tools } from "./tools";

export type Welcome = Extract<ServerMsg, { t: "welcome" }>;

/** Everything that only exists once the local player has joined a room. */
export interface Session extends Tools {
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
  /** What the player wears, and their health and air, as the server says. */
  gear: GearState;
  health: HealthState;
  queue: QueueState;
  menu: HoloMenu;
  /** The tactical map (M). */
  map: MapSource;
  /** The room's research (K), as the server says. */
  tech: TechState;
  /** The J-4 (worn when gear.back is), the suit's lamp (L) and the jetpack's roar. */
  jetpack: Jetpack;
  flashlight: Flashlight;
  thruster: Thruster;
}

export interface SessionDeps {
  camera: THREE.PerspectiveCamera;
  scene: WorldScene;
  audio: Audio;
  net: NetClient;
  input: Input;
  /** For offscreen renders (wrist-menu icons). */
  gl: THREE.WebGLRenderer;
  /** The three.js scene (world-placed things go here). */
  stage: THREE.Scene;
  /** Player info by id (self or remote). */
  who: (id: number) => PlayerInfo | undefined;
  /** A short HUD message. */
  toast: (text: string, color: string) => void;
  welcome: Welcome;
  /** Other players (the map shows them). */
  remotes: RemotePlayers;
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

  const mining = new MiningSystem(
    camera,
    scene.nodes,
    scene.ground,
    anim,
    rig,
    scene.particles,
    audio,
    net,
    scene.vegetation,
  );
  const interaction = new Interaction(camera, player, scene.vegetation, anim, audio, net);
  const menu = new HoloMenu(camera, viewModel.projector, audio, d.input, d.gl);
  camera.add(menu.root);
  const self = { id: w.id, name: d.name, hue: d.hue };
  const health: HealthState = { hp: HEALTH.MAX, toxic: false, filtered: false };
  const session = { inventory: w.inventory, gear: w.gear, health, tech: w.tech };
  const tools = createTools({ ...d, player, inventory: () => session.inventory });
  tools.machines.set(w.machines);
  tools.machines.setCables(w.cables);
  tools.belts.set(w.belts);
  tools.pipes.set(w.pipes);
  tools.structures.set(w.structures ?? []);
  for (const id of w.felled) scene.vegetation.fell(id);
  menu.onAction = holoActionHandler(menu, net, tools);
  const map = new MapSource(scene.world, mapFeeds(tools, d.remotes), localDiscoveryStore(w.room, scene.world.seed));
  tools.scanner.onReveal = (ids) => map.discovery.reveal(ids);
  const queue = { jobs: [], elapsed: 0 };
  const jetpack = new Jetpack();
  jetpack.worn = !!w.gear.back;
  player.boost = (dt, p, input) => jetpack.step(dt, p, input);
  const flashlight = new Flashlight(camera, (on) => audio.tone(on ? 1700 : 1100, 0.04, 0.035, "square"));
  const thruster = new Thruster(audio);
  return Object.assign(session, {
    ...{ jetpack, flashlight, thruster },
    ...tools,
    net,
    self,
    room: w.room,
    player,
    rig,
    viewModel,
    anim,
    mining,
    interaction,
    queue,
    menu,
    map,
  });
}

/** What the map reads from the live game. */
function mapFeeds(t: Tools, remotes: RemotePlayers) {
  return {
    players: () => remotes.placed(),
    pings: () => t.marks.active(),
    machines: () => t.machines.footprints(),
    cables: () => t.machines.cableStates(),
    belts: () => [...t.belts.laid.values()].map((l) => l.state),
    pipes: () => [...t.pipes.laid.values()].map((l) => l.state),
    structures: () => t.structures.all.values(),
  };
}
