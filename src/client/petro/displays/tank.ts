import * as T from "three";
import { MACHINES } from "../../../shared/data/machines";
import { FLUIDS } from "../../../shared/fluids/kinds";
import { t } from "../../../shared/i18n/t";
import type { MachineState } from "../../../shared/net/protocol";
import { tankAlarm } from "../../../shared/petro/status";
import type { BigTank } from "../../../shared/petro/types";
import type { ScreenFace } from "../../machines/machineStatus";

const panel = new T.PlaneGeometry(1.6, 0.8);
const uv = panel.getAttribute("uv");
for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
export function mountPanel(type: BigTank, material: T.Material) {
  const mesh = new T.Mesh(panel, material);
  const r = { tank2: 3.13, tank3: 6.28, tank4: 11.05 }[type];
  const a = type === "tank2" ? -0.342 : -0.52;
  mesh.position.set(Math.sin(a) * r, 1.86, Math.cos(a) * r);
  mesh.rotation.y = a;
  return mesh;
}
export function tankFace(m: MachineState): ScreenFace {
  const k = m.fluid ?? m.lock;
  const alarm = tankAlarm(m);
  const bar = m.water / MACHINES[m.type].tank;
  return {
    tone: alarm ? "warn" : "ok",
    status: k ? FLUIDS[k].upper : t("petro.emptyTank"),
    bar,
    big: `${Math.round(bar * 100)} %`,
    side: `${Math.round(m.water)} L`,
    note: alarm ?? `${Math.round((m.flow ?? 0) * 60)} L/min`,
    rows: [],
  };
}
