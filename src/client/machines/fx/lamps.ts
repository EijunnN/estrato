import * as THREE from "three";
import type { MachineType } from "../../../shared/data/machines";
import { GAUGE } from "../../../shared/petro/layout";
import { MACHINE_ANCHORS, MACHINE_PARTS, type MachinePart } from "../machineLibrary";

/** Status lamp colors: working, powered but idle, off. */
export const STATUS = {
  working: new THREE.Color("#5dff8a"),
  idle: new THREE.Color("#ffb43a"),
  off: new THREE.Color("#ff4a3a"),
};
/** Parts lit by the shared status-lamp material: every `*_lamp`, the extractor's beacon, coils and tower insulators. */
const LIT: readonly string[] = ["extractor_beacon", "generator_coils", "power_tower_insulators"];
export const LAMPS = new Set<string>(
  Object.values(MACHINE_PARTS)
    .flat()
    .filter((p) => p.endsWith("_lamp") || LIT.includes(p)),
);
/** Parts lit by the fire / melt glow. */
export const GLOWS = new Set<MachinePart>(["generator_fire", "smelter_core", "nexus_flux"]);
/** Level gauges: [part, height it sits at]. */
export const GAUGES: Partial<Record<MachinePart, number>> = {
  extractor_fill: MACHINE_ANCHORS.extractorFillY,
  storage2_fill: 0.38,
  storage3_fill: 0.38,
  storage4_fill: 0.38,
  storage_fill: MACHINE_ANCHORS.storageFillY,
  battery_fill: MACHINE_ANCHORS.batteryFillY,
  // A tank's sight glass: its strip starts at the foot of the glass and grows with the level (petro/petroDrive.ts).
  ...Object.fromEntries(Object.entries(GAUGE).map(([type, [y]]) => [`${type}_level`, y])),
};
export const GAUGE_COLOR: Partial<Record<MachineType, string>> = {
  storage2: "#ffad21",
  storage3: "#30eaca",
  storage4: "#bd75ff",
  storage: "#7fd6ff",
  battery: "#7dffa4",
};
