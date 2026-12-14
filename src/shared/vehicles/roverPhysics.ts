import { WORLD } from "../data/constants";
import { MACHINES } from "../data/machines";
import {
  circleOverPiece,
  isUpright,
  pieceTop,
  type StructureState,
  surfaceHeight,
  toLocal,
  toWorld,
} from "../data/structures";
import { t } from "../i18n/t";
import { type Footprint, machineGroundY } from "../rules/placement";
import { treeInTheWay } from "../world/vegetation";
import type { WorldGen } from "../world/worldgen";
import type { RoverState } from "./rover";
export interface Road {
  world: Pick<WorldGen, "height" | "vegetationChunk">;
  structures: StructureState[];
  machines: Footprint[];
  rovers: RoverState[];
  felled: (id: number) => boolean;
}
type Pose = Pick<RoverState, "x" | "y" | "z" | "yaw" | "id">;
export const wheels = [
  [-1, -1.39],
  [1, -1.39],
  [-1, 1.39],
  [1, 1.39],
] as const;
export function height(d: Road, x: number, z: number, y: number) {
  return surfaceHeight(d.world, d.structures, x, z, y + 1.1);
}
export function blocked(d: Road, p: Pose, r: number) {
  const { x, y, z } = p;
  if (y < WORLD.SEA_LEVEL - 0.35) return t("build.deepWater");
  for (const m of d.machines)
    if (Math.hypot(x - m.x, z - m.z) < r + MACHINES[m.type].radius && Math.abs(machineGroundY(m, d.world) - y) < 2.5)
      return t("build.machineInWay");
  for (const s of d.structures) {
    if (!circleOverPiece(s, x, z, r)) continue;
    if (isUpright(s.type)) {
      if (y >= s.y + 4 || y + 2.3 <= s.y) continue;
      if (s.type === "door_wall" && Math.abs(toLocal(s, x, z)[0]) + r <= 1.4 && y + 2.3 < s.y + 3) continue;
      return t("build.wallOrPillar");
    }
    const top = pieceTop(s, x, z, r);
    if (top !== null && top > y + 1.1 && top < y + 3.2) return t("build.noClearance");
  }
  for (const other of d.rovers) {
    if (other.id === p.id || Math.abs(other.y - y) > 2.4) continue;
    const [a, b] = toLocal({ ...other, rot: other.yaw }, x, z);
    if (Math.hypot(a, Math.max(0, Math.abs(b) - 1)) < r + 1.2) return t("build.otherRover");
  }
  if (treeInTheWay(d.world, x, z, r, d.felled)) return t("build.treeInWay");
}
export function surface(d: Road, p: Pose) {
  const pose = { ...p, rot: p.yaw };
  const h = wheels.map(([a, b]) => {
    const [x, z] = toWorld(pose, a, b);
    return height(d, x, z, p.y);
  }) as [number, number, number, number];
  const [l, r, a, b] = h;
  const y = (l + r + a + b) * 0.25;
  const pitch = Math.atan2(l + r - a - b, 5.56),
    roll = Math.atan2(r + b - l - a, 4);
  let reason: string | undefined;
  if (Math.min(...h, height(d, p.x, p.z, p.y)) < WORLD.SEA_LEVEL - 0.35) reason = t("build.deepWater");
  else if (
    Math.abs(y - p.y) > 1.5 ||
    Math.max(Math.abs(pitch), Math.abs(roll)) > 0.73 ||
    Math.abs(l + b - r - a) > 1.45
  )
    reason = t("build.roughGround");
  for (const offset of [-1, 0, 1]) {
    const [x, z] = toWorld(pose, 0, offset);
    reason ??= blocked(d, { ...p, x, z, y: y - offset * Math.sin(pitch) }, 1.2);
  }
  return { y, pitch, roll, reason };
}
export function exitPoint(d: Road, p: Pose) {
  for (const a of [2, -2, 3, -3, 4, -4])
    for (const b of [0, 1, -1, 2, -2]) {
      const [x, z] = toWorld({ ...p, rot: p.yaw }, a, b),
        y = height(d, x, z, p.y);
      if (Math.abs(y - p.y) < 1.3 && !blocked(d, { ...p, x, y, z }, 0.42)) return { x, y, z };
    }
}
export function stepRover(r: RoverState, d: Road, dt: number, gas: number, turn: number, brake: boolean) {
  const v = r.speed;
  r.braking = brake || gas * v < 0;
  r.steer += (turn - r.steer) * (1 - Math.exp(-8 * dt));
  const target = brake ? 0 : gas > 0 ? 20 : gas < 0 ? -8 : 0;
  const limit = dt * (brake ? 14 : r.braking ? 11 : gas ? 6 : 3);
  r.speed += Math.min(limit, Math.max(-limit, target - v));
  const dist = (r.speed + v) * 0.5 * dt;
  const yaw = r.yaw + (dist * r.steer * (brake ? 0.22 : 0.17)) / (1 + 0.09 * Math.abs(v));
  const dir = brake ? r.yaw - r.steer * 0.24 : yaw;
  const x = r.x - dist * Math.sin(dir),
    z = r.z - dist * Math.cos(dir);
  const ground = surface(d, { ...r, x, z, yaw });
  if (ground.reason) {
    r.speed = 0;
    return ground.reason;
  }
  const k = 1 - Math.exp(-16 * dt);
  r.x = x;
  r.z = z;
  r.yaw = yaw;
  r.y += (ground.y - r.y) * k;
  r.pitch += (ground.pitch - r.pitch) * k;
  r.roll += (ground.roll - r.roll) * k;
}
