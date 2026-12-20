import * as T from "three";
import { type CharacterPart, characterGeometry, loadCharacter } from "../client/character/characterLibrary";
import { DroneView } from "../client/drones/DroneView";
import { moduleCar } from "../client/freight/convoy";
import { gantry, titan } from "../client/freight/models";
import { signal } from "../client/freight/signal";
import { aircraft, tanker } from "../client/heavy/models";
import { Ship, yard } from "../client/horizon/scene/models";
import { itemGeometry, itemMaterial, loadItems } from "../client/items/itemLibrary";
import { MachineView } from "../client/machines/MachineView";
import {
  loadMachines,
  MACHINE_PARTS,
  type MachinePart,
  machineGeometry,
  machineLodGeometry,
} from "../client/machines/machineLibrary";
import { sill } from "../client/machines/mounts/footings";
import { machineMaterial, structureMaterial } from "../client/materials/industrialMaterial";
import { aurora, launchpad } from "../client/orbit/art/ship";
import { station } from "../client/orbit/art/station";
import { buildAvatarRig } from "../client/remote/avatar/avatarRig";
import {
  glassMaterial,
  loadStructures,
  type StructurePart,
  skylightFit,
  structureGeometry,
} from "../client/structures/structureLibrary";
import { TrainView } from "../client/trains/cars/TrainView";
import { RoverView } from "../client/vehicles/RoverView";
import { foliageAtlas, loadModels, type ModelLibrary } from "../client/world/models/modelLibrary";
import type { ItemId } from "../shared/data/items";
import type { MachineType } from "../shared/data/machines";
import type { Entry } from "./catalog";
import { wristGlass } from "./view/equipment";

let nature: ModelLibrary;
export async function libraries() {
  [nature] = await Promise.all([loadModels(), loadMachines(), loadCharacter(), loadItems(), loadStructures()]);
}
const extras = new Map<string, T.Object3D>();
function special(id: string, hue: number) {
  const key = id + (["operator", "rover"].includes(id) ? hue : "");
  let obj = extras.get(key);
  if (obj) return obj.clone();
  switch (id) {
    case "aurora":
      obj = aurora().root;
      break;
    case "launchpad":
      obj = launchpad().pad;
      break;
    case "orbital":
      obj = station().root;
      break;
    case "condor":
      obj = aircraft(false);
      break;
    case "mole":
      obj = aircraft(true);
      obj.scale.setScalar(0.78);
      break;
    case "tanker":
      obj = tanker();
      break;
    case "titan_x":
    case "titan":
      obj = titan();
      break;
    case "atlas":
      obj = moduleCar(false, new T.Group());
      break;
    case "gantry":
      obj = gantry();
      break;
    case "signal":
      obj = signal().group;
      break;
    case "rover":
      obj = new RoverView(hue).group;
      break;
    case "loco":
    case "wagon":
      obj = new TrainView()[id];
      break;
    case "drone":
      obj = new DroneView().group;
      break;
    case "umbra":
      obj = new Ship().root;
      break;
    case "yard":
      obj = yard(4);
      break;
    default: {
      const root = new T.Group();
      const rig = buildAvatarRig(root, hue);
      rig.shoulderL.rotation.z = -0.12;
      rig.shoulderR.rotation.z = 0.12;
      rig.elbowL.rotation.x = rig.elbowR.rotation.x = 0.3;
      obj = root;
    }
  }
  extras.set(key, obj);
  return obj.clone();
}
const foliage = new T.MeshStandardMaterial({ side: T.DoubleSide, alphaTest: 0.4 });
const trunk = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide });

export function create(e: Entry, hue: number, low = false, state = 0) {
  const group = new T.Group();
  let machine: MachineView | undefined;
  if (e.kind === "machine") {
    machine = new MachineView(e.id as MachineType, machineMaterial(hue));
    if (machine.sorter) machine.sorter.preview = state === 0;
    if (low) for (const [p, m] of machine.meshes) m.geometry = machineLodGeometry(p) ?? m.geometry;
    if (
      (e.source.includes("/machines/energy/") && e.id !== "pump") ||
      ["assembler", "splitter", "nexus", "sign_panel", "radar_tower", "floodlight"].includes(e.id)
    ) {
      const body = machine.meshes.get(MACHINE_PARTS[machine.type][0])!;
      body.geometry = sill(body.geometry);
    }
    group.add(machine.group);
    const sign = e.id === "sign_panel",
      warn = state === 2,
      off = state === 1;
    machine.screen?.show({
      tone: warn ? "warn" : off ? "off" : "ok",
      status: e.name,
      big: sign ? ["ESTRATO", "OFF", "ALERTA"][state] : warn ? "125 %" : off ? "0 %" : "72 %",
      side: "SIM",
      bar: warn ? 1 : off ? 0 : 0.72,
      note: sign ? "" : ["Operativa", "Apagada", "Sobrecarga"][state],
      rows: [],
    });
  } else if (e.kind === "structure") {
    const k = e.id.slice(10) as StructurePart;
    group.add(new T.Mesh(structureGeometry(k), structureMaterial()));
    if (k === "window_wall") group.add(new T.Mesh(structureGeometry("window_glass"), glassMaterial()));
    if (k === "skylight_roof") {
      const pane = new T.Mesh(structureGeometry("window_glass"), glassMaterial());
      pane.applyMatrix4(skylightFit);
      group.add(pane);
    }
  } else if (e.kind === "character") {
    const part = e.parts[0] as CharacterPart;
    if (part !== "fp_screen") group.add(new T.Mesh(characterGeometry(part), machineMaterial(hue)));
    if (part === "fp_screen" || part === "fp_device")
      group.add(new T.Mesh(characterGeometry("fp_screen"), wristGlass()));
  } else if (e.kind === "item") {
    const geo = itemGeometry(e.id.slice(5) as ItemId);
    if (geo) group.add(new T.Mesh(geo, itemMaterial()));
  } else if (e.kind === "world") {
    foliage.map = foliageAtlas();
    for (const n of e.parts)
      if (n.includes("_lod1") === (low && e.lod))
        group.add(new T.Mesh(nature(n), n.endsWith("foliage") ? foliage : trunk));
  } else if (e.kind === "special") group.add(special(e.id, hue));
  else {
    const p = e.parts[0] as MachinePart;
    group.add(new T.Mesh((low && machineLodGeometry(p)) || machineGeometry(p), machineMaterial(hue)));
  }
  const look = {
    working: state === 0,
    powered: state !== 1,
    fill: state === 1 ? 0 : 0.72,
    load: state === 2 ? 1 : 0.72,
  };
  const moving = group.children[0]?.children.filter((o) => ["fan", "auger", "axle"].includes(o.name)) ?? [];
  const tick = (dt: number) => {
    machine?.apply(look, dt);
    if (look.working)
      for (const o of moving) {
        if (o.name === "axle") o.rotation.x += dt * 8;
        else o.rotation.y += dt * (o.name === "fan" ? 19 : 10);
      }
  };
  tick(0.1);
  return { group, machine, tick, dispose: () => machine?.dispose() };
}
export const astronaut = (hue: number) => special("operator", hue);
