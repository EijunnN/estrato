import { MACHINES } from "../../../shared/data/machines";
import type { MachineState } from "../../../shared/net/protocol";
import type { MachineLook } from "../MachineView";
import { duration, type ScreenFace, type Tone } from "../machineStatus";

const pct = (share: number) => `${Math.round(Math.max(0, Math.min(1, share)) * 100)} %`;

/** Solar panel and battery on their models: the array tilts with the sun it gets, the gauge shows the charge. */
export function powerLook(m: MachineState): MachineLook {
  const def = MACHINES[m.type];
  const fill = m.type === "battery" ? (m.charge ?? 0) / def.capacity : (m.flow ?? 0) / Math.max(1, def.outputKW);
  return { working: m.working, powered: m.powered, fill, load: m.load };
}

/** A solar panel's display (kW it gets now, how much sun, in use) and a battery's (charge, kW in or out, status). */
export function powerFace(m: MachineState): ScreenFace {
  const def = MACHINES[m.type];
  const flow = m.flow ?? 0;
  if (m.type === "solar") {
    const sun = flow / def.outputKW;
    const [tone, status]: [Tone, string] = flow > 0 ? ["ok", "SOLAR ACTIVO"] : ["warn", "NOCHE"];
    const used = Math.round(m.load * def.outputKW);
    const note = flow > 0 ? `En uso ${used} kW · sol ${pct(sun)}` : "Sin sol · vuelve al amanecer";
    return { tone, status, big: `${flow} / ${def.outputKW} kW`, side: `☀ ${pct(sun)}`, bar: sun, note, rows: [] };
  }
  const charge = m.charge ?? 0;
  const share = charge / def.capacity;
  const [tone, status]: [Tone, string] =
    flow > 0
      ? ["ok", "CARGANDO"]
      : flow < 0
        ? ["warn", "DESCARGANDO"]
        : share >= 0.999
          ? ["ok", "LLENA"]
          : charge <= 0.01
            ? ["off", "VACÍA"]
            : ["warn", "EN ESPERA"];
  const note =
    flow > 0
      ? `+${flow} kW · llena en ${duration(((def.capacity - charge) * 1000) / flow)}`
      : flow < 0
        ? `${flow} kW · dura ${duration((charge * 1000) / -flow)}`
        : `${charge.toFixed(1)} / ${def.capacity} MJ`;
  return { tone, status, big: pct(share), side: `${charge.toFixed(1)} MJ`, bar: share, note, rows: [] };
}
