import {
  BLOCKS,
  type Block,
  capacity,
  FORGE_BILL,
  FORGE_S,
  GRID,
  held,
  inCore,
  isBlockKind,
  onDeck,
  SITE,
  sites,
  units,
} from "../../shared/horizon/deep";
import type { HorizonCommand, HState } from "../../shared/horizon/model";
import { type Reading, STORM } from "../../shared/horizon/sim";
import { entries, fits, pay } from "../../shared/orbit/catalog";
import type { Pilot, Point } from "../../shared/orbit/model";
import type { Ctx } from "./Horizon";

const cell = (v: unknown) =>
  typeof v === "number" && Number.isInteger(v) && v % GRID === 0 && Math.abs(v) <= 160 ? v : null;
const at = (base: Block[], x: number, z: number) => base.find((b) => b.x === x && b.z === z);
/** Does every block still touch the core through others. */
function joined(base: Block[]) {
  const seen = new Set<Block>();
  let grew = true;
  while (grew) {
    grew = false;
    for (const b of base) {
      if (seen.has(b)) continue;
      const near = [
        [GRID, 0],
        [-GRID, 0],
        [0, GRID],
        [0, -GRID],
      ].some(([dx, dz]) => {
        const [x, z] = [b.x + dx!, b.z + dz!];
        const n = at(base, x, z);
        return inCore(x, z) || (!!n && seen.has(n));
      });
      if (near) grew = !!seen.add(b);
    }
  }
  return seen.size === base.length;
}
export const back = (p: Pilot) => Object.assign(p, { x: 0, y: 0, z: 0, oxygen: 100, energy: 100 });

/** Work done on foot or in the suit at the deep base. Returns why an order was refused. */
export function deepCommand(c: Ctx, m: HorizonCommand): string | undefined {
  const { h, a, free } = c;
  if (a.zone !== "deep") return "Solo en la base profunda";
  if (m.op === "boots") {
    a.boots = !a.boots;
    return;
  }
  if (m.op === "rescue") {
    const target = c.find(m.index);
    if (target?.zone === "deep") {
      back(target);
      h.ledger.rescues++;
    }
    return;
  }
  if (m.op === "scan") {
    const i = sites(c.seed).findIndex((s) => Math.hypot(s.x - a.x, s.y - a.y, s.z - a.z) < SITE.R);
    if (i < 0) return "Acércate a un punto de investigación";
    if (h.clock < h.sites[i]!) return `Punto en reposo: ${Math.ceil(h.sites[i]! - h.clock)} s`;
    const n = Math.min(SITE.DATA, capacity(h.base) - units(h.store));
    if (n <= 0) return "La base no tiene espacio";
    h.store.field_data = (h.store.field_data ?? 0) + n;
    h.sites[i] = h.clock + SITE.REST;
    h.ledger.data += n;
    return;
  }
  const [x, z] = [cell(m.x), cell(m.y)];
  if (x === null || z === null || inCore(x, z)) return "Elige una casilla libre de la rejilla";
  if (Math.hypot(x - a.x, z - a.z) > 24) return "Acércate a menos de 24 m";
  const old = at(h.base, x, z);
  if (m.op === "unblock") {
    if (!old) return "Ahí no hay nada que desmontar";
    const rest = h.base.filter((b) => b !== old);
    if (!joined(rest)) return "Otros módulos se apoyan en este";
    if (old.kind === "depot" && units(h.store) > capacity(rest)) return "Vacía antes el depósito";
    h.base = rest;
    if (!free) for (const [id, n] of entries(BLOCKS[old.kind].cost)) h.store[id] = (h.store[id] ?? 0) + n;
    return;
  }
  if (m.op !== "block" || !isBlockKind(m.kind)) return "Orden desconocida";
  if (old) return "Casilla ocupada";
  if (h.base.length >= 120) return "La base no admite más módulos";
  if (!joined([...h.base, { kind: m.kind, x, z }])) return "Debe tocar la plataforma";
  const bill = BLOCKS[m.kind].cost;
  if (!free && !fits(h.store, bill)) return "Faltan materiales en la base";
  if (!free) pay(h.store, bill);
  h.base.push({ kind: m.kind, x, z });
}

/**
 * `dt` seconds of a suit at the base: walking on deck (which recharges it), or flying, where outside an anchored
 * zone the singularity pulls it in, harder with the distortion and twice as hard in a perturbation. True: rescued.
 */
export function drift(p: Pilot, v: Point, h: HState, r: Reading, dt: number, pins: Point[] = []) {
  const floor0 = onDeck(p.x, p.z, h.base) && Math.abs(p.y) < 0.05;
  const speed = floor0 ? 6 : 14;
  const next = { x: p.x + v.x * dt * speed, y: p.y + v.y * dt * speed, z: p.z + v.z * dt * speed };
  if (onDeck(next.x, next.z, h.base) && Math.abs(next.y) < 1.6 && (p.boots ? v.y <= 0.3 : v.y <= 0 && floor0)) {
    next.y = 0;
    p.oxygen = Math.min(100, p.oxygen + dt * 12);
    p.energy = Math.min(100, p.energy + dt * 12);
  } else {
    const storm = r.activity > STORM;
    p.oxygen -= dt * 0.45;
    p.energy -= dt * (0.42 * Math.hypot(v.x, v.y, v.z) + (storm ? 0.5 : 0));
    const safe =
      held(next.x, next.y, next.z, h.base) ||
      pins.some((q) => Math.hypot(q.x - next.x, q.y - next.y, q.z - next.z) < 60);
    if (!safe) next.z -= (1 + 3 * r.distortion) * (storm ? 2 : 1) * dt;
  }
  if (p.oxygen <= 0 || p.energy <= 0 || Math.hypot(next.x, next.y, next.z) > 480) {
    back(p);
    h.ledger.rescues++;
    return true;
  }
  Object.assign(p, next);
  return false;
}

/** The base's own machines: each calibrator turns lenses, a dark core and field data into a collector core. */
export function baseTick(h: HState, dt: number) {
  for (const b of h.base) {
    if (b.kind !== "forge") continue;
    if (!fits(h.store, FORGE_BILL)) {
      b.cycle = 0;
      continue;
    }
    b.cycle = (b.cycle ?? 0) + dt / FORGE_S;
    if (b.cycle < 1) continue;
    b.cycle = 0;
    pay(h.store, FORGE_BILL);
    h.store.collector_core = (h.store.collector_core ?? 0) + 1;
  }
}
