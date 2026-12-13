import type { MachineType } from "../../../shared/data/machines";

/** One machine's sound: a filtered drone, a hum, a band of noise, all pulsed by a slow LFO. */
export interface Timbre {
  wave: OscillatorType;
  /** Drone pitch (Hz) and the lowpass it goes through. */
  base: number;
  cutoff: number;
  drone: number;
  /** A pure hum (Hz) under or over the drone. */
  hum: number;
  humGain: number;
  noise: BiquadFilterType;
  noiseFreq: number;
  noiseQ: number;
  noiseGain: number;
  /** Rhythm (Hz) and how deep it cuts (0..1). */
  pulse: number;
  depth: number;
}

/** How each building sounds while it works; low, filtered and quiet so a factory never tires the ear. */
export function timbreOf(type: MachineType, load: number): Timbre | null {
  if (type === "roboport")
    return { ...SERVO, wave: "sine", base: 93, hum: 279, drone: 0.072, noiseGain: 0.022, pulse: 0.47 };
  if (type === "generator") {
    // Combustion engine: a growling 50–75 Hz drone that chugs, and exhaust breath, both rising with load.
    const base = 50 + 25 * load;
    return { ...ENGINE, base, cutoff: 170 + 220 * load, hum: base * 2, noiseGain: 0.05 + 0.06 * load, pulse: base / 4 };
  }
  if (type === "extractor") return DRILL;
  if (type === "smelter") return FURNACE;
  if (type === "assembler") return SERVO;
  if (type === "pump") return PUMP;
  if (type === "gas_collector") return INTAKE;
  if (type === "refinery") return REFINERY;
  if (type === "manufacturer") return HEAVY_SERVO;
  if (type === "reactor") {
    // Reactor: a deep, steady 55–60 Hz field hum with a faint glassy (Cherenkov) overtone, over the cooling tower's steam.
    const base = 55 + 5 * load;
    return { ...REACTOR, base, hum: base * 31, drone: 0.1 + 0.06 * load, noiseGain: 0.05 + 0.06 * load };
  }
  if (type === "turbine") {
    // Steam turbine: a whine that climbs with load over the boiler's hiss.
    const base = 96 + 60 * load;
    return { ...STEAM, base, cutoff: 420 + 500 * load, hum: base * 3, noiseGain: 0.05 + 0.07 * load };
  }
  return null;
}

/** Electric motor and the water rushing through the impeller. */
const PUMP: Timbre = {
  ...{ wave: "triangle", base: 74, cutoff: 320, drone: 0.08, hum: 148, humGain: 0.02 },
  ...{ noise: "lowpass", noiseFreq: 520, noiseQ: 0.8, noiseGain: 0.11, pulse: 1.6, depth: 0.25 },
};
const STEAM: Timbre = {
  ...{ wave: "sawtooth", base: 96, cutoff: 420, drone: 0.06, hum: 288, humGain: 0.014 },
  ...{ noise: "highpass", noiseFreq: 2600, noiseQ: 0.7, noiseGain: 0.05, pulse: 0.22, depth: 0.1 },
};

const ENGINE: Timbre = {
  ...{ wave: "sawtooth", base: 50, cutoff: 170, drone: 0.16, hum: 100, humGain: 0.035 },
  ...{ noise: "bandpass", noiseFreq: 420, noiseQ: 0.7, noiseGain: 0.05, pulse: 12.5, depth: 0.3 },
};
/** Geared motor and the auger's knock, on the beat of its head bobbing. */
const DRILL: Timbre = {
  ...{ wave: "triangle", base: 62, cutoff: 260, drone: 0.13, hum: 124, humGain: 0.025 },
  ...{ noise: "bandpass", noiseFreq: 1300, noiseQ: 1.2, noiseGain: 0.045, pulse: 2.86, depth: 0.55 },
};
/** Burner roar (low band of noise, slowly breathing) over a faint 100 Hz electric hum. */
const FURNACE: Timbre = {
  ...{ wave: "sine", base: 100, cutoff: 400, drone: 0.045, hum: 200, humGain: 0.012 },
  ...{ noise: "bandpass", noiseFreq: 260, noiseQ: 0.6, noiseGain: 0.22, pulse: 0.35, depth: 0.2 },
};
/** Servo drone with a thin whine and air hiss; the press adds its own thump each stroke. */
const SERVO: Timbre = {
  ...{ wave: "sawtooth", base: 82, cutoff: 300, drone: 0.07, hum: 330, humGain: 0.01 },
  ...{ noise: "bandpass", noiseFreq: 2200, noiseQ: 2, noiseGain: 0.014, pulse: 0.9, depth: 0.15 },
};

/** Gas collector: a low intake turbine and a continuous pressurised hiss. */
const INTAKE: Timbre = {
  ...{ wave: "sawtooth", base: 46, cutoff: 210, drone: 0.11, hum: 92, humGain: 0.03 },
  ...{ noise: "highpass", noiseFreq: 3200, noiseQ: 0.6, noiseGain: 0.055, pulse: 0.4, depth: 0.08 },
};
/** Refinery: a chemical burble in the low mids, on the beat of its compressor. */
const REFINERY: Timbre = {
  ...{ wave: "triangle", base: 70, cutoff: 240, drone: 0.07, hum: 140, humGain: 0.015 },
  ...{ noise: "bandpass", noiseFreq: 340, noiseQ: 1.4, noiseGain: 0.16, pulse: 1.25, depth: 0.45 },
};
/** Reactor (base, hum and levels follow load: see timbreOf). */
const REACTOR: Timbre = {
  ...{ wave: "sine", base: 57, cutoff: 300, drone: 0.14, hum: 1767, humGain: 0.006 },
  ...{ noise: "lowpass", noiseFreq: 900, noiseQ: 0.5, noiseGain: 0.09, pulse: 0.12, depth: 0.05 },
};
/** Manufacturer: heavy servos, lower than the assembler's; each cycle adds a weld (Voice.weld). */
const HEAVY_SERVO: Timbre = {
  ...{ wave: "sawtooth", base: 58, cutoff: 240, drone: 0.09, hum: 232, humGain: 0.012 },
  ...{ noise: "bandpass", noiseFreq: 1600, noiseQ: 1.6, noiseGain: 0.02, pulse: 0.7, depth: 0.2 },
};
