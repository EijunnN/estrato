/**
 * Server benchmark of the factory simulation with pipes (G11): machines + pipe circuits per tick.
 *
 *     bun tools/petro/bench.ts                 the engine in this tree
 *     BEFORE=<dir> bun tools/petro/bench.ts    the same rooms on an older PipeSim (a checkout of src/server/pipes)
 *
 * Two rooms at each size: "water" is only what existed before G11 (pumps, supports, turbines, tanks), so both
 * engines can run it; "petro" is a refinery row (well, tank, tower, cracker, tanks, generator, fittings).
 */
import { MachineSim } from "../../src/server/machines/MachineSim";
import type { MachineType } from "../../src/shared/data/machines";

type Sim = { add: (...a: never[]) => unknown; tick(dt: number): unknown; all: Map<number, unknown> };
const before = process.env.BEFORE;
const { PipeSim } = (await import(before ? `${before}/PipeSim.ts` : "../../src/server/pipes/PipeSim")) as {
  PipeSim: new (m: MachineSim) => Sim & { add(a: number, b: number, l: number, c: number, s?: undefined, g?: number, slots?: object): unknown };
};

function room(kind: "water" | "petro", target: number) {
  const machines = new MachineSim();
  const pipes = new PipeSim(machines);
  let x = 0;
  const put = (type: MachineType, set: object = {}) => Object.assign(machines.add(type, (x += 12), 0, 0, 0, null), set);
  const pipe = (a: { id: number }, b: { id: number }, aSlot?: number, bSlot?: number) =>
    pipes.add(a.id, b.id, 12, 6, undefined, 3, { ...(aSlot === undefined ? {} : { aSlot }), ...(bSlot === undefined ? {} : { bSlot }) });
  const power = (list: Array<{ id: number }>) => {
    const pole = put("pole");
    for (let i = 0; i < 8; i++) machines.addCable(put("generator", { fuel: { coal: 1e6 } }).id, pole.id, 1);
    for (const m of list) machines.addCable(pole.id, m.id, 1);
  };
  while (machines.all.size < target) {
    if (kind === "water") {
      const pump = put("pump3");
      let last: { id: number } = pump;
      const taps = [];
      for (let i = 0; i < 6; i++) {
        const s = put("pipe_support");
        pipe(last, s, i === 0 ? 0 : undefined);
        last = s;
        taps.push(s);
      }
      for (let i = 0; i < 4; i++) pipe(taps[i]!, put("turbine", { fuel: { coal: 1e6 } }));
      pipe(taps[4]!, put("fluid_tank"));
      power([pump]);
    } else {
      const well = put("oil_derrick", { fluid: "crude", rich: 1 });
      const crude = put("tank2");
      const valve = put("flow_valve", { limit: 480 });
      const towers = [put("distiller"), put("distiller"), put("distiller")];
      const hub = put("pipe_support");
      const outs = [put("tank3"), put("tank3"), put("tank3")];
      const racks = [put("pipe_support"), put("pipe_support"), put("pipe_support")];
      const cracker = put("cracker", { recipe: "crack" });
      const pump = put("pump");
      const refinery = put("fuel_refinery", { recipe: "refine_fuel" });
      const fuel = put("tank2");
      const gen = put("fuel_gen");
      const waste = put("tank2");
      pipe(well, crude, 0, 0);
      pipe(crude, valve, 1, 0);
      pipe(valve, hub, 1);
      for (const tower of towers) {
        pipe(hub, tower, undefined, 0);
        for (let k = 0; k < 3; k++) pipe(tower, racks[k]!, 1 + k);
      }
      for (let k = 0; k < 3; k++) pipe(racks[k]!, outs[k]!, undefined, 0);
      pipe(outs[1]!, cracker, 1, 0);
      pipe(pump, cracker, undefined, 1);
      pipe(cracker, racks[0]!, 2);
      pipe(cracker, racks[2]!, 3);
      pipe(cracker, waste, 4, 0);
      pipe(outs[0]!, refinery, 1, 0);
      pipe(refinery, fuel, 2, 0);
      pipe(outs[1]!, gen, 2, 0);
      power([well, ...towers, cracker, pump, refinery]);
    }
  }
  return { machines, pipes, pipeCount: (pipes as unknown as { all: Map<number, unknown> }).all.size };
}

const DT = 0.1;
console.log(`engine: ${before ? `before (${before})` : "this tree"} · bun ${Bun.version} · dt ${DT} s`);
console.log("room    machines  pipes   ms/tick  (machines / pipes)   heap MB   alloc kB/tick");
for (const kind of ["water", "petro"] as const) {
  if (before && kind === "petro") continue;
  for (const n of [100, 500, 1000, 5000]) {
    const { machines, pipes, pipeCount } = room(kind, n);
    for (let i = 0; i < 50; i++) {
      machines.tick(DT);
      pipes.tick(DT);
    }
    Bun.gc(true);
    const heap0 = process.memoryUsage().heapUsed;
    let tm = 0;
    let tp = 0;
    const ticks = n > 1000 ? 100 : 300;
    for (let i = 0; i < ticks; i++) {
      const a = performance.now();
      machines.tick(DT);
      const b = performance.now();
      pipes.tick(DT);
      tm += b - a;
      tp += performance.now() - b;
    }
    const grown = (process.memoryUsage().heapUsed - heap0) / 1024 / ticks;
    Bun.gc(true);
    const heap = process.memoryUsage().heapUsed / 1048576;
    const row = [kind.padEnd(7), String(machines.all.size).padStart(8), String(pipeCount).padStart(6)];
    row.push(((tm + tp) / ticks).toFixed(3).padStart(9), `(${(tm / ticks).toFixed(3)} / ${(tp / ticks).toFixed(3)})`.padStart(20));
    console.log([...row, heap.toFixed(1).padStart(9), grown.toFixed(0).padStart(11)].join(" "));
  }
}
