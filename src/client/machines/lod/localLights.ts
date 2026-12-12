import { PointLight } from "three";
import type { MachineView } from "../MachineView";

/** Each Three light adds work to every lit pixel, even when its machine is offscreen. */
const MAX_LIGHTS = 4;
export function localLight(view: MachineView) {
  let light: PointLight | undefined;
  view.group.traverse((o) => {
    if (o instanceof PointLight) {
      light = o;
      light.visible = false;
    }
  });
  return light;
}

interface Source {
  lod: { light: PointLight | undefined };
  view: Pick<MachineView, "group">;
  state: { working: boolean };
}

/** Re-select at the display cadence. Keep a stable count across welder flashes to avoid shader rebuilds. */
export function selectLights(placed: Iterable<Source>, eye?: { x: number; z: number; y?: number }) {
  const near: { light: PointLight; score: number }[] = [];
  for (const { lod, view, state } of placed) {
    if (!lod.light) continue;
    const p = view.group.position;
    const d2 = eye ? (p.x - eye.x) ** 2 + (p.z - eye.z) ** 2 + (p.y - (eye.y ?? p.y)) ** 2 : 0;
    near.push({ light: lod.light, score: d2 + (state.working ? 0 : 1e6) });
  }
  near.sort((a, b) => a.score - b.score);
  for (let i = 0; i < near.length; i++) near[i]!.light.visible = i < MAX_LIGHTS;
}
