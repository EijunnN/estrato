import type { BuildSystem } from "../../src/server/machines/BuildSystem";
import type { MachineState } from "../../src/shared/net/protocol";

/** Run `build` for `seconds` in 0.1 s steps (`each` before every step). */
export const run = (build: BuildSystem, seconds: number, each?: () => void) => {
  for (let t = 0; t < seconds - 1e-9; t += 0.1) {
    each?.();
    build.tick(0.1);
  }
};

/** Consumers that always want power (extractors kept empty by `empty`), `n` × 90 kW, cabled to `from`. */
export const drills = (build: BuildSystem, n: number, from: MachineState) =>
  Array.from({ length: n }, (_, i) => {
    const ex = build.machines.add("extractor", 100 + i * 7, 100, 0, 0, null);
    build.machines.addCable(from.id, ex.id, 1);
    return ex;
  });

export const empty = (list: MachineState[]) => () => {
  for (const ex of list) ex.stored = 0;
};

/** A generator full of logs cabled to `m`, far from everything (it powers it for the whole test). */
export function powered(build: BuildSystem, m: MachineState): MachineState {
  const gen = build.machines.add("generator", m.x - 40, m.z - 40, 0, 0, null);
  gen.fuel.logs = 40;
  build.machines.addCable(gen.id, m.id, 3);
  return gen;
}

/** Fuel energy left in a generator, turbine or reactor (MJ): what burns now plus what is loaded. */
export const fuelLeft = (m: MachineState, mj: (item: string) => number) =>
  m.burn + Object.entries(m.fuel).reduce((n, [item, k]) => n + (k ?? 0) * mj(item), 0);
