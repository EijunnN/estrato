import type * as THREE from "three";
import { ITEMS } from "../../shared/data/items";
import { RECIPE_BY_ID } from "../../shared/data/recipes";
import { STRUCTURE_FOR_ITEM } from "../../shared/data/structures";
import { TECH_BY_ID } from "../../shared/data/tech";
import { isAnomalyCrystal } from "../../shared/gravity/anomalies";
import { t } from "../../shared/i18n/t";
import type { Inventory, PlayerInfo } from "../../shared/net/protocol";
import type { Audio } from "../audio/Audio";
import { MachineAudio } from "../audio/MachineAudio";
import { Ambience } from "../audio/world/Ambience";
import { BeltMode } from "../belts/BeltMode";
import { Belts } from "../belts/Belts";
import { Blueprints } from "../blueprints/Blueprints";
import { entry } from "../blueprints/entry";
import { DismantleMode } from "../build/DismantleMode";
import { SupportLegs } from "../elevation/SupportLegs";
import { Frontier } from "../frontier/Frontier";
import type { HoloMenu } from "../holo/HoloMenu";
import type { HoloAction } from "../holo/pages/context";
import { MachineSmoke } from "../machines/fx/MachineSmoke";
import { Machines } from "../machines/Machines";
import { RemoteGhosts } from "../machines/RemoteGhosts";
import type { NetClient } from "../net/NetClient";
import { CoreCrystals } from "../overclock/CoreCrystals";
import { PipeMode } from "../pipes/PipeMode";
import { Pipes } from "../pipes/Pipes";
import type { PlayerController } from "../player/PlayerController";
import { useConfig } from "../quick/machineConfig";
import { QuickSlots } from "../quick/quickSlots";
import { Scanner } from "../scanner/Scanner";
import { StructureMode } from "../structures/StructureMode";
import { Structures } from "../structures/Structures";
import { BuildMode } from "../systems/BuildMode";
import { Marks } from "../systems/Marks";
import { TreeFelling } from "../systems/TreeFelling";
import { Railway } from "../trains/Railway";
import { Rovers } from "../vehicles/Rovers";
import { WireMode } from "../wires/WireMode";
import type { WorldScene } from "../world/WorldScene";

/** What players build and leave in the world: machines (with their smoke and sound), build previews, cables, belts, water pipes, pings, scanner pulses, felled trees. */
export interface Tools {
  salvage: DismantleMode;
  rovers: Rovers;
  blueprints: Blueprints;
  machines: Machines;
  smoke: MachineSmoke;
  machineAudio: MachineAudio;
  /** The planet's ambience (wind by biome, shore, night). */
  ambience: Ambience;
  ghosts: RemoteGhosts;
  build: BuildMode;
  wire: WireMode;
  belts: Belts;
  laying: BeltMode;
  pipes: Pipes;
  piping: PipeMode;
  railway: Railway;
  structures: Structures;
  raising: StructureMode;
  marks: Marks;
  scanner: Scanner;
  felling: TreeFelling;
  cores: CoreCrystals;
  /** Crashed capsules, the mini-drone swarm and the ghosts of robot jobs. */
  frontier: Frontier;
  hotbar: QuickSlots;
  /** Legs and gantries under raised belt and pipe supports. */
  legs: SupportLegs;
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
  /** A short HUD message. */
  toast: (text: string, color: string) => void;
  /** Who we are and the cores already collected (the welcome). */
  welcome?: Pick<
    import("./Session").Welcome,
    "id" | "cores" | "blueprints" | "rovers" | "capsules" | "alts" | "robots"
  >;
}

export function createTools(d: ToolDeps): Tools {
  const { scene, net, audio } = d;
  const machines = new Machines(scene.ground, scene.colliders, scene.nodes, scene.lighting.shadowDistance);
  const smoke = new MachineSmoke(machines);
  const legs = new SupportLegs(machines, scene.ground);
  machines.group.add(legs.mesh);
  const machineAudio = new MachineAudio(audio, machines);
  const ambience = new Ambience(audio, scene.world, () => scene.day.night);
  const ghosts = new RemoteGhosts(scene.ground, d.who);
  const structures = new Structures(scene.ground, scene.colliders, machines);
  const veg = scene.vegetation;
  const eye = [d.camera, scene.world, scene.ground] as const;
  const raising = new StructureMode(...eye, structures, machines, veg, d.player, net, audio, d.inventory);
  const felled = (tree: number) => scene.vegetation.felled.has(tree);
  const wire = new WireMode(d.camera, scene.world, scene.ground, machines, d.player, net, audio, d.inventory, felled);
  const belts = new Belts(scene.world, (id) => machines.placed.get(id)?.state);
  const build = new BuildMode(...eye, machines, scene.vegetation, d.player, net, audio, belts, d.inventory);
  const laying = new BeltMode(...eye, machines, belts, d.player, net, audio, d.inventory, felled);
  const pipes = new Pipes(scene.world, (id) => machines.placed.get(id)?.state, d.player.pos);
  const piping = new PipeMode(...eye, machines, pipes, d.player, net, audio, d.inventory, felled);
  const railway = new Railway({ ...d, machines, felled });
  const marks = new Marks(d.camera, scene.ground, net, audio);
  const scanner = new Scanner(scene.world, d.player.pos, audio, d.toast);
  const felling = new TreeFelling(scene.vegetation, scene.particles, audio);
  const collected = (mine: boolean, id: number) => {
    if (mine) d.toast(isAnomalyCrystal(id) ? t("prompts.gravFragment") : t("prompts.coreTaken"), "#c99cff");
  };
  const cores = new CoreCrystals(scene.world, net, scanner, collected, d.welcome?.id ?? -1);
  cores.collect(d.welcome?.cores ?? []);
  const frontier = new Frontier(d, machines, scanner, cores.taken);
  const placed = [machines, smoke, ghosts, build, wire, belts, laying, pipes, piping, railway, structures, raising];
  for (const t of [...placed, marks, scanner, felling, cores, frontier]) d.stage.add(t.group);
  const all = {
    salvage: new DismantleMode(d),
    rovers: new Rovers(d, machines),
    blueprints: new Blueprints(d),
    ...{ machines, smoke, machineAudio, ghosts, build, wire, belts, laying, pipes, piping, structures, raising },
    railway,
  };
  const hotbar = new QuickSlots(all, () => stopModes(all));
  return { ...all, marks, scanner, felling, hotbar, cores, ambience, legs, frontier };
}

type Modes = Pick<
  Tools,
  "salvage" | "rovers" | "blueprints" | "build" | "wire" | "laying" | "piping" | "raising" | "railway"
>;

export function holoActionHandler(menu: HoloMenu, net: NetClient, tools: Modes & Pick<Tools, "machines">) {
  return (a: NonNullable<HoloAction>) => {
    if (a.t === "replay") return menu.onReplay?.(a.nexusId);
    if (a.t === "blueprint") {
      menu.close();
      stopModes(tools);
      tools.blueprints.start(a.bp);
      return;
    }
    if (a.t === "copyConfig" || a.t === "pasteConfig") {
      const m = tools.machines.placed.get(a.id)?.state;
      if (m) menu.say(...useConfig(a.t === "copyConfig" ? "copy" : "paste", m, (msg) => net.send(msg)));
      return;
    }
    if (a.t === "place" || a.t === "wire" || a.t === "lay" || a.t === "pipe" || a.t === "track") {
      menu.close();
      stopModes(tools);
      if (a.t === "place" && (a.item === "rover" || a.item === "hover")) tools.rovers.start(a.item);
      else if (a.t === "place" && STRUCTURE_FOR_ITEM[a.item]) tools.raising.start(a.item);
      else if (a.t === "place") tools.build.start(a.item);
      else if (a.t === "wire") tools.wire.start(a.from);
      else if (a.t === "pipe") tools.piping.start(a.from, a.grade);
      else if (a.t === "track") tools.railway.mode.start(a.from);
      else tools.laying.start(a.from, a.port, a.tier);
      return;
    }
    if (a.t === "signText") {
      const write = (text?: string) => text !== undefined && net.send({ t: "logic_set", id: a.id, text });
      return void entry(t("prompts.signEntry"), 28, a.text).then(write);
    }
    net.send(a);
    if (a.t === "rover_pickup") menu.close();
    if (a.t === "cancel") menu.say(t("prompts.jobCancelled"), "#ffc04a");
    else if (a.t === "machine" && a.op === "dismantle") menu.close();
    else if (a.t === "research") menu.say(t("prompts.researchActive", { name: TECH_BY_ID[a.tech].name }), "#c9a6ff");
    else if (a.t === "craft") {
      const r = RECIPE_BY_ID.get(a.recipe);
      if (r) menu.say(t("prompts.queued", { name: ITEMS[r.output].name, n: a.count }));
    }
  };
}

/** End whichever build, wire, belt, pipe, structure or track mode is running; true if one was. */
export function stopModes(t: Modes): boolean {
  const was =
    t.build.active || t.wire.active || t.laying.active || t.piping.active || t.raising.active || t.railway.mode.active;
  const bp = t.blueprints.active || t.rovers.active || t.salvage.active;
  t.salvage.stop();
  t.rovers.stop();
  t.blueprints.stop();
  t.raising.stop();
  t.build.stop();
  t.wire.stop();
  t.laying.stop();
  t.piping.stop();
  t.railway.mode.stop();
  return was || bp;
}
