import { ITEM_MESHES } from "../client/items/itemLibrary";
import { MACHINE_PARTS } from "../client/machines/machineLibrary";
import { STRUCTURE_MESHES } from "../client/structures/structureLibrary";
import { ITEMS, type ItemId } from "../shared/data/items";
import { MACHINES, type MachineType } from "../shared/data/machines";
import { CATEGORIES, RECIPES } from "../shared/data/recipes";
import { STRUCTURES, type StructureType } from "../shared/data/structures";
import { equipment } from "./view/equipment";

export interface Catalog {
  files: { path: string; size: number; mtime: number; names: string[] }[];
  scripts: string[];
}
export type Entry = {
  id: string;
  name: string;
  category: string;
  block: string;
  source: string;
  file: string;
  size: number;
  lod: boolean;
  kind: string;
  parts: string[];
};
const epochs: Record<string, string> = {
  grid: "G14",
  petro: "G11",
  mills: "G10",
  storage: "Almacenes",
  hydro: "Hidráulica",
  hydraulics: "Hidráulica",
  gravity: "G6",
  horizon: "G8",
};
function energySource(id: string) {
  const groups = {
    works: ["pump", "generator", "turbine", "solar", "battery"],
    physics: ["reactor", "cooling_tower", "fusion", "annihilator"],
    lines: ["pole", "power_tower", "power_switch", "logic_sensor", "hover_pad"],
    grid: ["battery_bank", "geothermal", "transformer", "substation", "grid_socket", "breaker", "control_room"],
  };
  if (id === "beam_receiver") return "tools/blender/horizon/receiver.py";
  if (["fuel_gen", "gas_turbine", "combined"].includes(id)) return "tools/blender/machines/petro_power.py";
  const group = Object.entries(groups).find(([, ids]) => ids.includes(id));
  return group ? `tools/blender/machines/energy/${group[0]}.py` : undefined;
}
function fluidSource(id: string) {
  if (["tank2", "tank3", "tank4"].includes(id)) return "tools/blender/machines/petro_tanks.py";
  const groups = {
    pressure: ["booster", "booster2"],
    filling: ["packager", "unpackager"],
    stations: ["fluid_dock", "fuel_station"],
    controls: ["pipe_cross", "fluid_splitter", "flow_meter", "pipe_rack", "check_valve", "flow_valve"],
  };
  const group = Object.entries(groups).find(([, ids]) => ids.includes(id));
  return group ? `tools/blender/machines/fluids/${group[0]}.py` : undefined;
}
function logisticsSource(id: string) {
  const groups = {
    depots: ["storage", "storage2", "storage3"],
    fields: ["storage4", "grav_coupler", "grav_anchor", "grav_lift", "gravity_field"],
    routing: ["lift", "support", "pipe_support", "merger", "smart_splitter"],
    flight: ["roboport", "drone_port"],
    rail: ["train_station", "rail_pillar"],
    reservoir: ["fluid_tank"],
  };
  const group = Object.entries(groups).find(([, ids]) => ids.includes(id));
  return group ? `tools/blender/machines/logistics/${group[0]}.py` : undefined;
}
export function catalog(data: Catalog) {
  const rows: Entry[] = [];
  const used = new Set<string>();
  function add(id: string, name: string, category: string, kind: string, parts: string[], script = "", block = "") {
    const f = data.files.find((f) => f.names.includes(parts[0]));
    const bundle = f?.path.split("/").pop()?.split(".")[0] ?? "";
    const exact = data.scripts.find((s) => s.endsWith(`/${id}.py`) && s.includes("/machines/"));
    const source =
      script ||
      energySource(id) ||
      fluidSource(id) ||
      logisticsSource(id) ||
      exact ||
      data.scripts.find((s) => s.endsWith(`/${bundle}.py`)) ||
      "tools/blender/machines/build.py";
    rows.push({
      id,
      name,
      category,
      kind,
      parts,
      source,
      file: f?.path ?? "",
      size: f?.size ?? 0,
      block:
        block ||
        (["accelerator", "quantum_fab", "cryostat", "containment", "cooling_tower", "deep_drill"].includes(id)
          ? "G4"
          : ["fusion", "annihilator"].includes(id)
            ? "G5"
            : epochs[bundle]) ||
        "General",
      lod: kind !== "special" && !!f && parts.some((n) => f.names.includes(`${n}_lod1`) || n.includes("_lod1")),
    });
    for (const p of parts) used.add(p);
  }
  for (const type of Object.keys(MACHINES) as MachineType[]) {
    const m = MACHINES[type],
      cat = RECIPES.find((r) => r.output === m.item)?.category;
    add(type, m.name, CATEGORIES.find((c) => c.id === cat)?.name ?? "Industria", "machine", [...MACHINE_PARTS[type]]);
  }
  for (const key of Object.keys(STRUCTURE_MESHES) as (keyof typeof STRUCTURE_MESHES)[]) {
    if (key === "window_glass") continue;
    add(
      `structure_${key}`,
      STRUCTURES[key as StructureType]?.name ?? key,
      "Construcción",
      "structure",
      [STRUCTURE_MESHES[key]],
      "tools/blender/structures/build.py",
    );
  }
  for (const [id, n] of Object.entries(ITEM_MESHES))
    add(n, ITEMS[id as ItemId].name, "Objetos", "item", [n], "tools/blender/items/build.py");
  for (const [id, name, src, part, block] of [
    ["aurora", "Lanzadera Aurora", "orbit/art/ship", "", "G7"],
    ["launchpad", "Puerto espacial", "orbit/art/ship", "", "G7"],
    ["orbital", "Estación orbital", "orbit/art/station", "", "G7"],
    ["condor", "Cóndor VTOL", "heavy/models", "", "G13"],
    ["mole", "Topo · Minero aéreo", "heavy/models", "", "G13"],
    ["tanker", "Titán cisterna", "heavy/models", "", "G13"],
    ["titan_x", "Titán X", "freight/titan", "", "G13"],
    ["titan", "Titán · Camión autónomo", "freight/titan", "", "G12"],
    ["atlas", "Atlas · Vagón", "freight/convoy", "", "G12"],
    ["gantry", "Grúa intermodal", "freight/models", "", "G12"],
    ["signal", "Señal de bloque", "freight/signal", "", "G12"],
    ["rover", "Rover 4×4", "vehicles/RoverView", "rover_body", "G3"],
    ["drone", "Dron logístico", "drones/DroneView", "drone_body", ""],
    ["loco", "Locomotora", "trains/cars/TrainView", "train_loco", ""],
    ["wagon", "Vagón de carga", "trains/cars/TrainView", "train_wagon", ""],
    ["operator", "Operador", "remote/avatar/avatarRig", "tp_torso", ""],
    ["umbra", "Umbra", "horizon/scene/models", "umbra_body", "G8"],
    ["yard", "Astillero", "horizon/scene/models", "yard_dock", "G8"],
  ])
    add(
      id,
      name,
      id === "operator" ? "Equipo" : ["G7", "G8"].includes(block) ? "Orbital" : "Transporte",
      "special",
      part ? [part] : [],
      `src/client/${src}.ts`,
      block,
    );
  for (const f of data.files) {
    if (f.path.includes("/character/")) {
      for (const n of f.names) {
        const [title, file] = equipment[n] ?? [n.replaceAll("_", " "), "build"];
        add(`body_${n}`, title, "Equipo", "character", [n], `tools/blender/character/${file}.py`);
      }
    } else if (f.path.includes("/world/")) {
      for (const id of new Set(f.names.map((n) => n.split("_lod")[0])))
        add(
          id,
          id.replaceAll("_", " "),
          "Entorno",
          "world",
          f.names.filter((n) => n.split("_lod")[0] === id),
          "tools/blender/build.py",
        );
    } else if (/\/(machines|horizon)\//.test(f.path)) {
      for (const n of f.names)
        if (!used.has(n) && !n.includes("_lod"))
          add(`part_${n}`, n.replaceAll("_", " "), f.path.includes("horizon") ? "Orbital" : "Componentes", "part", [n]);
    }
  }
  return rows.sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true }));
}
