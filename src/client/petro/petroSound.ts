import { Vector3 } from "three";
import type { MachineType } from "../../shared/data/machines";
import { isPetro, type PetroType } from "../../shared/petro/types";
import type { Timbre } from "../audio/machines/timbres";

const base: Timbre = {
  ...{ wave: "triangle", base: 70, cutoff: 260, drone: 0.08, hum: 140, humGain: 0.015 },
  ...{ noise: "bandpass", noiseFreq: 400, noiseQ: 1, noiseGain: 0.08, pulse: 1, depth: 0.3 },
};
type Voice = (load: number) => Partial<Timbre>;
/** The knock of a walking beam, low and slow; a rotary table grinding faster; a platform's deep machinery. */
const knock =
  (hz: number, beat: number): Voice =>
  () => ({
    ...{ base: hz, hum: hz * 2, drone: 0.13, noiseFreq: 900, noiseQ: 1.3, noiseGain: 0.05, pulse: beat, depth: 0.6 },
  });
/** A column or a vessel at work: steam hissing through valves over a low burble. */
const hiss =
  (hz: number, breath: number): Voice =>
  () => ({
    ...{ base: hz, hum: hz * 2, drone: 0.06, noise: "highpass", noiseFreq: 2400, noiseQ: 0.7, noiseGain: 0.06 },
    ...{ pulse: breath, depth: 0.18 },
  });
/** Burners roaring under a furnace. */
const roar =
  (hz: number): Voice =>
  () => ({
    ...{
      wave: "sine",
      base: hz,
      hum: hz * 2,
      drone: 0.05,
      noiseFreq: 240,
      noiseQ: 0.6,
      noiseGain: 0.2,
      pulse: 0.3,
      depth: 0.2,
    },
  });
/** Liquids pumped and stirred, on the beat of a compressor. */
const burble =
  (hz: number, beat: number): Voice =>
  () => ({
    ...{ base: hz, hum: hz * 2, noiseFreq: 340, noiseQ: 1.4, noiseGain: 0.15, pulse: beat, depth: 0.45 },
  });
const VOICES: Partial<Record<PetroType, Voice>> = {
  oil_pump: knock(44, 0.67),
  oil_derrick: knock(52, 2.2),
  oil_platform: knock(33, 0.5),
  distiller: hiss(58, 0.2),
  cracker: roar(86),
  fuel_refinery: burble(64, 1.6),
  polymer_plant: burble(92, 2.4),
  chem_plant: burble(110, 0.8),
  treatment: burble(48, 0.45),
  // A transformer's hum with the crackle of gas breaking off the plates.
  electrolyzer: () => ({
    ...{ wave: "sawtooth", base: 100, cutoff: 360, hum: 300, humGain: 0.02, noise: "highpass", noiseFreq: 4200 },
    ...{ noiseQ: 2, noiseGain: 0.03, pulse: 7.3, depth: 0.7 },
  }),
  packager: () => ({
    wave: "sawtooth",
    base: 76,
    hum: 304,
    noiseFreq: 1900,
    noiseQ: 2,
    noiseGain: 0.02,
    pulse: 0.5,
    depth: 0.5,
  }),
  unpackager: () => ({
    wave: "sawtooth",
    base: 68,
    hum: 272,
    noiseFreq: 1500,
    noiseQ: 2,
    noiseGain: 0.02,
    pulse: 0.5,
    depth: 0.5,
  }),
  // Big slow pistons: a grave chug that quickens with the load.
  fuel_gen: (load) => ({
    ...{
      wave: "sawtooth",
      base: 34 + 10 * load,
      cutoff: 150 + 160 * load,
      drone: 0.18,
      hum: 68 + 20 * load,
      humGain: 0.04,
    },
    ...{ noiseFreq: 300, noiseQ: 0.7, noiseGain: 0.05 + 0.06 * load, pulse: 5 + 5 * load, depth: 0.4 },
  }),
  // A turbine spooling up: the whine and the rush of air climb together.
  gas_turbine: (load) => ({
    ...{ wave: "sawtooth", base: 130 + 170 * load, cutoff: 500 + 900 * load, drone: 0.05, hum: 520 + 680 * load },
    ...{
      humGain: 0.012,
      noise: "highpass",
      noiseFreq: 3000,
      noiseQ: 0.6,
      noiseGain: 0.06 + 0.08 * load,
      pulse: 0.2,
      depth: 0.08,
    },
  }),
  combined: (load) => ({
    ...{
      wave: "sawtooth",
      base: 40 + 12 * load,
      cutoff: 220 + 300 * load,
      drone: 0.14,
      hum: 240 + 200 * load,
      humGain: 0.02,
    },
    ...{ noise: "highpass", noiseFreq: 2200, noiseQ: 0.6, noiseGain: 0.07 + 0.06 * load, pulse: 0.25, depth: 0.1 },
  }),
  booster: () => ({
    base: 84,
    hum: 168,
    noise: "lowpass",
    noiseFreq: 520,
    noiseQ: 0.8,
    noiseGain: 0.1,
    pulse: 9,
    depth: 0.25,
  }),
  booster2: () => ({
    base: 60,
    hum: 120,
    noise: "lowpass",
    noiseFreq: 480,
    noiseQ: 0.8,
    noiseGain: 0.12,
    pulse: 6,
    depth: 0.25,
  }),
  fluid_dock: () => ({
    base: 72,
    hum: 144,
    noise: "lowpass",
    noiseFreq: 600,
    noiseQ: 0.8,
    noiseGain: 0.09,
    pulse: 2,
    depth: 0.2,
  }),
  fuel_station: () => ({
    base: 96,
    hum: 192,
    noise: "lowpass",
    noiseFreq: 700,
    noiseQ: 0.8,
    noiseGain: 0.05,
    pulse: 3,
    depth: 0.2,
  }),
};

/** How a machine of G11 sounds while it works (null: it makes no sound of its own, or it is not one of them). */
export function petroTimbre(type: MachineType, load: number): Timbre | null {
  const voice = isPetro(type) ? VOICES[type] : undefined;
  return voice ? { ...base, ...voice(load) } : null;
}

type Vent = [x: number, y: number, z: number, size: number];
/** Where steam and exhaust leave each model, with how big the plume is (petro_*.py: stack lips and vents). */
const VENTS: Partial<Record<PetroType, Vent[]>> = {
  distiller: [
    [-2.9, 10.8, -2.2, 0.9],
    [-0.9, 22.5, -1.5, 0.5],
  ],
  cracker: [
    [-2.2, 11.7, 0.9, 1],
    [-2.2, 10.3, -2.2, 0.8],
    [2.2, 9.6, -1.6, 0.6],
  ],
  chem_plant: [[-2.6, 10.4, -2.8, 0.6]],
  unpackager: [[1.6, 5.35, -1.2, 0.3]],
  fuel_gen: [
    [-0.2, 8.76, -0.6, 0.8],
    [-1.9, 8.06, 0.08, 0.6],
  ],
  gas_turbine: [[0, 8.1, -4, 1.2]],
  combined: [
    [3.2, 27, -2.6, 1.6],
    [-4.2, 8.2, 4.6, 2.2],
  ],
  electrolyzer: [[-1.5, 7.2, -2.3, 0.3]],
};
const point = new Vector3();
/** Each plume of a working machine of G11: `emit(where in machine space, how big)`. */
export function petroVents(type: MachineType, emit: (at: Vector3, big: number) => void) {
  if (!isPetro(type)) return;
  for (const [x, y, z, big] of VENTS[type] ?? []) emit(point.set(x, y, z), big);
}
