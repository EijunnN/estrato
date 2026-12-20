import { isItemId } from "../../shared/data/items";
import { distance, pathLength, type Service, units } from "../../shared/freight/fleet";
import type { MachineState } from "../../shared/net/protocol";
import type { WorldGen } from "../../shared/world/worldgen";
import { depositOre } from "../state/DepositLedger";

export function restoreService(
  m: MachineState,
  data: Service,
  all: Map<number, MachineState>,
  world: WorldGen,
): Service | undefined {
  const { kind, path, target } = data;
  if (kind !== "dig" && kind !== "airlift" && kind !== "record") return;
  if (!Number.isSafeInteger(target) || m.trainMode !== "load") return;
  const station = all.get(target);
  if (
    kind !== "dig" &&
    (station?.type !== "train_station" || station.trainMode !== "unload" || station.trainLine !== m.trainLine)
  )
    return;
  const b = kind === "dig" ? world.deposit(target) : station;
  if (!b || !Array.isArray(path) || path.length < 2 || path.length > (kind === "record" ? 152 : 2)) return;
  if (path.some((p) => !Number.isFinite(p?.x) || !Number.isFinite(p?.z))) return;
  if (distance(path[0]!, m) > 0.01 || distance(path.at(-1)!, b) > 0.01) return;
  const length = pathLength(path);
  if (length < 12 || length > units[kind].range) return;
  const cargo: Service["cargo"] = {};
  let left: number = units[kind].capacity;
  for (const [id, n] of Object.entries(data.cargo ?? {})) {
    if (!left || !isItemId(id) || !Number.isSafeInteger(n) || n <= 0) continue;
    if (kind === "dig" && id !== depositOre(world, target)) continue;
    cargo[id] = Math.min(left, n);
    left -= cargo[id];
  }
  return {
    kind,
    target,
    length,
    path: path.map(({ x, z }) => ({ x, z })),
    cargo,
    delivered: Number.isSafeInteger(data.delivered) ? Math.max(0, data.delivered) : 0,
    progress: Number.isFinite(data.progress) ? Math.max(0, Math.min(1, data.progress)) : 0,
    charge: Number.isFinite(data.charge) ? Math.max(0, Math.min(1, data.charge!)) : 0,
    delay: Number.isFinite(data.delay) ? Math.max(0, Math.min(0.5, data.delay)) : 0,
    returning: data.returning === true && (kind === "dig" || left === units[kind].capacity),
    paused: data.paused === true,
    boost: kind !== "record" && data.boost === true,
  };
}
