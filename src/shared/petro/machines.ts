import { type MachineDef, machine } from "../data/catalog/machineDef";
import { GAS_FUELS, LIQUID_FUELS } from "../fluids/kinds";
import { beltMouths, type FluidLink, type FluidPort, ringFlanges, sideFlanges } from "../fluids/ports";
import type { PetroType } from "./types";

/** [name, radius, height]: what every definition starts from. */
type Size = [name: string, radius: number, height: number];
const SIZES: Record<PetroType, Size> = {
  oil_pump: ["Extractor petrolífero Mk.1", 3.6, 7.2],
  oil_derrick: ["Torre de perforación Mk.2", 4.4, 24],
  oil_platform: ["Plataforma petrolera marina", 11, 30],
  distiller: ["Torre de destilación fraccionada", 5.2, 24],
  cracker: ["Planta de craqueo", 4.8, 12],
  fuel_refinery: ["Refinería de combustible", 5.2, 8.5],
  polymer_plant: ["Planta de polímeros", 4.6, 9.5],
  chem_plant: ["Planta química", 4.8, 10.5],
  electrolyzer: ["Electrolizador", 4.2, 7.2],
  treatment: ["Planta de tratamiento", 5, 6.4],
  packager: ["Envasadora industrial", 3.4, 5.8],
  unpackager: ["Desenvasadora", 3.4, 5.4],
  fuel_gen: ["Generador de combustible", 4.8, 8.8],
  gas_turbine: ["Turbina de gas industrial", 5.6, 8.2],
  combined: ["Central de ciclo combinado", 9.8, 27],
  tank2: ["Depósito industrial", 3.6, 8.4],
  tank3: ["Gran depósito cilíndrico", 6.8, 14.5],
  tank4: ["Terminal petroquímica", 12, 19],
  booster: ["Bomba de presión Mk.1", 1.5, 2.7],
  booster2: ["Bomba de presión Mk.2", 2.1, 3.5],
  check_valve: ["Válvula antirretorno", 0.75, 1.7],
  flow_valve: ["Válvula reguladora de caudal", 0.85, 2.1],
  fluid_splitter: ["Distribuidor de fluidos", 1.3, 2.1],
  pipe_cross: ["Cruce independiente de tuberías", 1, 2.4],
  flow_meter: ["Medidor digital de caudal", 0.85, 2.3],
  pipe_rack: ["Soporte múltiple de tuberías", 1.1, 3.6],
  fluid_dock: ["Estación ferroviaria de líquidos", 3.8, 7.5],
  fuel_station: ["Estación de repostaje", 2.2, 3.8],
};

export const PETRO_NAMES = Object.fromEntries(Object.entries(SIZES).map(([k, v]) => [k, v[0]])) as Record<
  PetroType,
  string
>;
const base = (type: PetroType) => {
  const [name, radius, height] = SIZES[type];
  return { type, item: type, name, radius, height };
};
const piped = (ports: FluidPort[]) => ({ fluidPorts: ports, pipePort: ports[0]!, pipeLinks: ports.length });
const edge = (r: number) => Math.round((r + 0.05) * 100) / 100;

/** A plant: `ins` and `outs` fluid flanges on its sides, belt mouths behind and in front, `tank` litres of each fluid. */
function plant(type: PetroType, drawKW: number, fluid: [number, number], belts: [number, number], tank = 120) {
  const r = edge(SIZES[type][1]);
  return machine({
    ...base(type),
    ...{ drawKW, tank, capacity: 60, maxLinks: 2, head: 12 },
    ...piped(sideFlanges(r, fluid[0], fluid[1])),
    ports: beltMouths(r, belts[0], belts[1]),
  });
}

/** A well on an oil field: `rate` L/s of crude into a manifold of `outs` flanges (one body of fluid). */
function well(type: PetroType, drawKW: number, rate: number, outs: number, onOil: "land" | "sea") {
  const r = edge(SIZES[type][1]);
  return machine({
    ...base(type),
    ...{ drawKW, rate, capacity: rate * 15, maxLinks: 2, head: 12, onOil, onWater: onOil === "sea" },
    ...piped(ringFlanges(r, outs, "out", outs > 1 ? 0.3 * outs : 2 * Math.PI)),
  });
}

/** A generator fed by pipe: `fuels` on its first flange, cooling water on the second when it boils `rate` L/s. */
function burner(type: PetroType, outputKW: number, fuels: readonly FluidPort["accepts"][], rate = 0) {
  const ports = sideFlanges(edge(SIZES[type][1]), fuels.length, 0).map((p, i) => ({ ...p, accepts: fuels[i] }));
  return machine({
    ...base(type),
    ...{ outputKW, rate, tank: outputKW / 20, maxLinks: 6, fuelEfficiency: rate ? 1.5 : 1 },
    ...piped(ports),
  });
}

/** A storage tank: `tank` litres of one fluid behind `n` flanges, moving at most `rate` L/s. */
const store = (type: PetroType, tank: number, rate: number, n: number) =>
  machine({ ...base(type), ...{ tank, rate, head: 14 }, ...piped(ringFlanges(edge(SIZES[type][1]), n)) });

/** A fitting on a line: flanges front and back (and to the sides), joined inside by `links` or by sharing a lane. */
function fitting(type: PetroType, ports: Array<[side: number, lane: number, y?: number]>, links: FluidLink[] = []) {
  const r = SIZES[type][1];
  const list = ports.map(([side, lane, y = 1.2]): FluidPort => {
    const yaw = [Math.PI, 0, Math.PI / 2, -Math.PI / 2][side]!;
    return {
      flow: "any",
      lane,
      y,
      yaw,
      x: side < 2 ? 0 : side === 2 ? r : -r,
      z: side === 0 ? -r : side === 1 ? r : 0,
    };
  });
  return machine({ ...base(type), ...piped(list), ...(links.length ? { links } : {}) });
}
const through = (type: PetroType, link: Omit<FluidLink, "from" | "to"> = {}) =>
  fitting(
    type,
    [
      [0, 0],
      [1, 1],
    ],
    [{ from: 0, to: 1, ...link }],
  );

export const PETRO_MACHINES: Record<PetroType, MachineDef> = {
  oil_pump: well("oil_pump", 90, 2, 1, "land"),
  oil_derrick: well("oil_derrick", 320, 8, 2, "land"),
  oil_platform: well("oil_platform", 750, 20, 4, "sea"),
  distiller: plant("distiller", 300, [1, 3], [0, 0], 240),
  cracker: plant("cracker", 260, [2, 3], [1, 0]),
  fuel_refinery: plant("fuel_refinery", 220, [2, 2], [1, 0]),
  polymer_plant: plant("polymer_plant", 240, [2, 1], [2, 1]),
  chem_plant: plant("chem_plant", 280, [2, 2], [2, 1]),
  electrolyzer: plant("electrolyzer", 900, [1, 2], [0, 0]),
  treatment: plant("treatment", 180, [1, 1], [1, 1]),
  packager: plant("packager", 90, [1, 0], [1, 1]),
  unpackager: plant("unpackager", 90, [0, 1], [1, 1]),
  fuel_gen: burner("fuel_gen", 3600, [LIQUID_FUELS]),
  gas_turbine: burner("gas_turbine", 6000, [GAS_FUELS]),
  combined: burner("combined", 12000, [[...LIQUID_FUELS, ...GAS_FUELS], ["water"]], 5),
  tank2: store("tank2", 12_000, 40, 4),
  tank3: store("tank3", 60_000, 80, 4),
  tank4: store("tank4", 240_000, 160, 6),
  booster: { ...through("booster", { cap: 20, lift: 24 }), drawKW: 60, maxLinks: 1 },
  booster2: { ...through("booster2", { cap: 40, lift: 60 }), drawKW: 180, maxLinks: 1 },
  check_valve: through("check_valve"),
  flow_valve: through("flow_valve"),
  // In at the back; the front outlet is served first, then the left one, then the right one.
  fluid_splitter: fitting(
    "fluid_splitter",
    [0, 1, 2, 3].map((k) => [k, k]),
    [1, 2, 3].map((to) => ({ from: 0, to, rank: to - 1 })),
  ),
  // Two lines cross without meeting: one straight through, the other over it.
  pipe_cross: fitting("pipe_cross", [
    [0, 0],
    [1, 0],
    [3, 1, 1.95],
    [2, 1, 1.95],
  ]),
  flow_meter: fitting("flow_meter", [
    [0, 0],
    [1, 0],
  ]),
  // Three lines one over another on one post: each level joins two pipes, from any side.
  pipe_rack: machine({
    ...base("pipe_rack"),
    ...piped([0, 0, 1, 1, 2, 2].map((lane) => ({ flow: "any", lane, x: 0, y: 1.2 + lane * 0.9, z: 0 }))),
  }),
  // By a train station: fills the tank wagons of that station's trains, or empties them into its pipe.
  fluid_dock: machine({
    ...base("fluid_dock"),
    ...{ drawKW: 90, tank: 3000, rate: 40, maxLinks: 2, head: 12 },
    ...piped(ringFlanges(edge(3.8), 2, "any", Math.PI)),
  }),
  fuel_station: machine({
    ...base("fuel_station"),
    ...{ drawKW: 30, tank: 300, maxLinks: 1 },
    ...piped([{ flow: "in", x: 0, y: 1.2, z: -edge(2.2), yaw: Math.PI, accepts: ["fuel", "turbofuel"] }]),
  }),
};
