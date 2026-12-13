import { type ItemId, isItemId } from "../../shared/data/items";
import { HOVER } from "../../shared/vehicles/hover";
import type { Drive, RoverClientMsg } from "../../shared/vehicles/msgs";
import { burn, energy, entries, fuelValue, type RoverState, TANK, TRUNK, units } from "../../shared/vehicles/rover";
import { type Road, surface } from "../../shared/vehicles/roverPhysics";
import { bulk } from "../control/bulk";
import type { BuildDeps } from "../machines/buildDeps";
import type { ServerPlayer } from "../state/players";

export function unload(d: BuildDeps, p: ServerPlayer, r: RoverState) {
  const items: [ItemId, number][] = [[r.kind ?? "rover", 1], ...entries(r.trunk), ...entries(r.fuel)];
  if (!d.fits(p, items)) return "No cabe el vehículo con su carga";
  for (const [i, n] of items) p.inventory[i] = (p.inventory[i] ?? 0) + n;
  d.syncInventory(p);
}
export function transfer(d: BuildDeps, p: ServerPlayer, r: RoverState, m: Extract<RoverClientMsg, { t: "rover_op" }>) {
  const { item: i, count = 1, op } = m;
  if (op === "same" || op === "collect") {
    if (!bulk(p.inventory, r.trunk, r.kind ? HOVER.TRUNK : TRUNK, op))
      return "Sin espacio o materiales para transferir";
    d.syncInventory(p);
    return;
  }
  if (
    !isItemId(i) ||
    !Number.isSafeInteger(count) ||
    count < 1 ||
    !["fuel", "store", "withdraw"].includes(op) ||
    typeof op !== "string"
  )
    return "Lote no válido";
  if (op === "fuel" && (r.kind || !fuelValue(i)))
    return r.kind ? "Se recarga sobre una estación" : "Combustible no válido";
  const hold = r.kind ? HOVER.TRUNK : TRUNK;
  const out = op === "withdraw";
  const from = out ? r.trunk : p.inventory,
    to = out ? p.inventory : op === "fuel" ? r.fuel : r.trunk;
  const n = Math.min(count, from[i] ?? 0, out ? count : (op === "fuel" ? TANK : hold) - units(to));
  if (n <= 0 || (out && !d.fits(p, [[i, n]]))) return "Falta espacio o material";
  from[i] = (from[i] ?? 0) - n;
  to[i] = (to[i] ?? 0) + n;
  d.syncInventory(p);
}

export const NO_FUEL = "Sin combustible · F para repostar";
export function drive(r: RoverState, m: Drive, d: Road, dt: number) {
  const { x, y, z, yaw, pitch, roll, speed, steer, braking } = m;
  const dx = x - r.x,
    dz = z - r.z,
    len = Math.hypot(dx, dz);
  if (
    ![x, y, z, yaw, pitch, roll, speed, steer].every(Number.isFinite) ||
    typeof braking !== "boolean" ||
    Math.abs(steer) > 1 ||
    speed < -8 ||
    speed > 20 ||
    Math.abs(speed) > Math.abs(r.speed) + 6.1 * dt ||
    len > Math.min(20.05, Math.abs(r.speed) + 6.1 * dt) * dt ||
    Math.abs(yaw - r.yaw) > len * 0.25 ||
    Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) > len * (0.32 + Math.abs(yaw - r.yaw))
  )
    return "Movimiento inválido";
  if ((len || speed) && !energy(r)) return NO_FUEL;
  const along = -(dx * Math.sin(yaw) + dz * Math.cos(yaw));
  if (along < -8.01 * dt || (speed * along < 0 && Math.abs(speed) > 11 * dt)) return "Sentido inválido";
  const steps = Math.max(1, Math.ceil(len / 0.35));
  const at = { ...r };
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    at.x = r.x + k * dx;
    at.z = r.z + k * dz;
    at.yaw = r.yaw + k * (yaw - r.yaw);
    const ground = surface(d, at);
    if (ground.reason) return ground.reason;
    at.y = ground.y;
    at.pitch = ground.pitch;
    at.roll = ground.roll;
  }
  if (Math.abs(at.y - y) > 1.5) return "Altura inválida";
  if (!burn(r, len)) {
    return NO_FUEL;
  }
  Object.assign(r, { x, z, yaw, speed, steer, braking, y: at.y, pitch: at.pitch, roll: at.roll });
}
