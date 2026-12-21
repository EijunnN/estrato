import type * as THREE from "three";
import { HEALTH } from "../../shared/data/constants";
import { surfaceHeight } from "../../shared/data/structures";
import type { TechState } from "../../shared/data/tech";
import type { GearState, HealthState, Inventory, PlayerInfo, QueueState, ServerMsg } from "../../shared/net/protocol";
import type { Audio } from "../audio/Audio";
import { bindMetal, contacts } from "../audio/feel/contact";
import { Thruster } from "../audio/thruster";
import type { Input } from "../core/Input";
import { Drones } from "../drones/Drones";
import { flightIn } from "../gravity/suit/flight";
import { HoloMenu } from "../holo/HoloMenu";
import { localDiscoveryStore } from "../holo/map/Discovery";
import { MapSource } from "../holo/map/MapSource";
import type { NetClient } from "../net/NetClient";
import { beltUnder } from "../player/beltRide";
import { CameraRig } from "../player/CameraRig";
import { Flashlight } from "../player/Flashlight";
import { Jetpack } from "../player/Jetpack";
import { PlayerController } from "../player/PlayerController";
import { ViewModel } from "../player/viewmodel/ViewModel";
import { ViewModelAnimator } from "../player/viewmodel/ViewModelAnimator";
import { Zipline } from "../player/Zipline";
import { ZipFx } from "../quick/zipFrame";
import type { RemotePlayers } from "../remote/RemotePlayers";
import { Interaction } from "../systems/Interaction";
import { MiningSystem } from "../systems/MiningSystem";
import { radarScan } from "../utility/radarScan";
import type { WorldScene } from "../world/WorldScene";
import { spawnPoint } from "./spawnPoint";
import { createTools, holoActionHandler, type Tools } from "./tools";
export type Welcome = Extract<ServerMsg, { t: "welcome" }>;
/** Everything that only exists once the local player has joined a room. */
export interface Session extends Tools, Pick<Welcome, "industry"> {
  audio: Audio;
  net: NetClient;
  self: PlayerInfo;
  hasCrew: () => boolean;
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
  /** The room's research (K) and co-op campaign, as the server says. */
  tech: TechState;
  campaign: Welcome["campaign"];
  /** The J-4 (worn when gear.back is), the suit's lamp (L) and the jetpack's roar. */
  jetpack: Jetpack;
  flashlight: Flashlight;
  thruster: Thruster;
  /** Cargo drones, flying or on their pads. */
  drones: Drones;
  zipline: Zipline;
  zipFx: ZipFx;
  /** A short HUD message. */
  toast: (text: string, color: string) => void;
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
/** Spawn the local player (where they left, or facing the starter ore field) with its first-person rig and systems. */
export function createSession(d: SessionDeps): Session {
  const { camera, scene, audio, net, welcome: w } = d;
  for (const [id, amount] of w.nodes) scene.nodes.setAmount(id, amount);
  for (const id of w.taken) scene.vegetation.taken.add(id);
  scene.vegetation.markBranchesDirty();

  // Rig/animator are created after the controller but referenced by its callbacks.
  const late: { rig?: CameraRig; anim?: ViewModelAnimator } = {};
  const step = contacts(d, () => ({ player, structures: tools.structures }));
  const player: PlayerController = new PlayerController(scene.ground, scene.colliders, {
    onJump: () => {
      late.rig?.onJump();
      late.anim?.onJump();
      step(0.55, "jump");
    },
    onLand: (impact) => {
      late.rig?.onLand(impact);
      late.anim?.onLand(impact);
      if (impact > 2) step(impact, "land");
    },
    onStep: (_foot, k) => step(k),
  });

  const rig = new CameraRig(camera, player);
  rig.baseFov = d.fov;
  const viewModel = new ViewModel(d.hue);
  camera.add(viewModel.root);
  const anim = new ViewModelAnimator(viewModel, player);
  late.rig = rig;
  late.anim = anim;

  const mineAt = [camera, scene.nodes, scene.ground, anim, rig, scene.particles] as const;
  const mining = new MiningSystem(...mineAt, audio, net, scene.vegetation);
  const interaction = new Interaction(camera, player, scene.vegetation, anim, audio, net);
  const menu = new HoloMenu(camera, viewModel.projector, audio, d.input, d.gl);
  camera.add(menu.root);
  const self = { id: w.id, name: d.name, hue: d.hue };
  const health: HealthState = { hp: HEALTH.MAX, toxic: false, filtered: false };
  const session = { inventory: w.inventory, gear: w.gear, health, tech: w.tech, campaign: w.campaign };
  const tools = createTools({ ...d, player, inventory: () => session.inventory });
  tools.machines.set(w.machines);
  tools.belts.set(w.belts);
  tools.pipes.set(w.pipes);
  bindMetal(mining, tools);
  tools.structures.set(w.structures ?? []);
  tools.machines.setCables(w.cables);
  const at = spawnPoint(w.spawn, scene.world); // after the structures: back on the floor they left from
  player.spawn(at.x, at.z, at.yaw, at.y);
  tools.railway.load(w.rails ?? [], w.trains ?? []);
  const drones = new Drones(tools.machines, audio, () => scene.day.night);
  d.stage.add(drones.group);
  drones.set(w.drones ?? []);
  for (const id of w.felled) scene.vegetation.fell(id);
  menu.onAction = holoActionHandler(menu, net, tools);
  const feeds = { ...mapFeeds(tools, d.remotes), drones: () => drones.marks(), ...tools.railway.feeds() };
  const map = new MapSource(scene.world, feeds, localDiscoveryStore(w.room, scene.world.seed));
  tools.scanner.onReveal = (ids) => map.discovery.reveal(ids);
  radarScan.bind(scene.world, () => tools.cores.taken);
  Object.assign(interaction, { cores: tools.cores, anomalies: tools.frontier.anomalies });
  const queue = { jobs: [], elapsed: 0 };
  const jetpack = new Jetpack(w.gear.back);
  player.boost = flightIn(jetpack, tools.machines, scene);
  player.belt = (x, y, z) => beltUnder(x, y, z, tools.belts.laid.values());
  const powered = (id: number) => !!tools.machines.placed.get(id)?.state.powered;
  const zipline = new Zipline(
    () => tools.machines.zipCables(),
    (c) => powered(c.a) || powered(c.b),
    (x, z, y) => surfaceHeight(scene.ground, tools.machines.floors, x, z, y),
  );
  zipline.worn = !!w.gear.hands;
  player.carry = (dt, p, input) => tools.railway.ride.step(dt, p, input) || zipline.step(dt, p, input);
  const zipFx = new ZipFx(audio, scene.particles);
  const flashlight = new Flashlight(camera, (on) => audio.tone(on ? 1700 : 1100, 0.04, 0.035, "square"));
  const thruster = new Thruster(audio);
  return Object.assign(session, {
    audio,
    ...{ jetpack, flashlight, thruster, drones, zipline, zipFx, toast: d.toast },
    ...tools,
    net,
    self,
    hasCrew: () => d.remotes.list().length > 0,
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
    rovers: () => t.rovers.all.values(),
    structures: () => t.structures.all.values(),
    capsules: () => t.frontier.capsules,
  };
}
