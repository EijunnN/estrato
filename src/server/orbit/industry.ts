import { MACHINES } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import { orbitalMW, orbitalSeconds } from "../../shared/operator/orbital";
import { cost, type Deed, entries, fits, modules, pay, processes } from "../../shared/orbit/catalog";
import type { rocks } from "../../shared/orbit/model";
import { type Command, distance, type Piece, type Pilot, type State, step } from "../../shared/orbit/model";
import { isStore } from "../../shared/storage/types";

const units = (inv: Inventory) => entries(inv).reduce((n, [, v]) => n + v, 0);
export function build(s: State, p: Pilot, m: Command, free: boolean) {
  const { point: q, kind, op } = m;
  if (
    !q ||
    !Number.isInteger(q.x) ||
    !Number.isInteger(q.z) ||
    q.x % 6 ||
    q.z % 6 ||
    Math.hypot(q.x, q.z) > 42 ||
    Math.hypot(q.x - p.x, p.y, q.z - p.z) > 18
  )
    return t("orbitOps.offGrid");
  const rot = Number.isInteger(m.rot) ? m.rot! & 3 : 0;
  const found = s.pieces.find((b) => !b.remote && b.x === q.x && b.z === q.z);
  if (op === "copy") {
    const plan = s.pieces.filter((b) => !b.remote && Math.abs(b.x - q.x) <= 6 && Math.abs(b.z - q.z) <= 6);
    if (!plan.length) return t("orbitOps.emptySelection");
    s.plan = plan.map((b) => ({ ...b, x: b.x - q.x, z: b.z - q.z, cycle: 0 }));
    return;
  }
  if (op === "remove") {
    if (!found) return t("orbitOps.noModule");
    if (!free) for (const [id, n] of entries(cost(found.kind))) s.stock[id] = (s.stock[id] ?? 0) + n;
    s.pieces.splice(s.pieces.indexOf(found), 1);
    return;
  }
  if (
    typeof kind !== "string" ||
    !Object.hasOwn(modules, kind) ||
    (m.index !== undefined && (!Number.isInteger(m.index) || m.index < 0 || m.index >= 15))
  )
    return t("orbitOps.unknownModule");
  const batch: Piece[] =
    op === "paste"
      ? s.plan.map((b) => {
          const a = step(b.x, b.z, rot);
          return { ...b, x: q.x + a.x, z: q.z + a.z, rot: (b.rot + rot) % 4 };
        })
      : [{ x: q.x, z: q.z, rot, kind, target: (m.index ?? 0) >>> 0, cycle: 0 }];
  if (!batch.length || s.pieces.length + batch.length > 128) return t("orbitOps.emptyPlan");
  const bill: Inventory = {};
  for (const b of batch) {
    if (Math.hypot(b.x, b.z) > 42 || Math.max(Math.abs(b.x), Math.abs(b.z)) <= 12 || b.target >= 15)
      return t("orbitOps.reservedZone");
    const prior = s.pieces.find((a) => a.x === b.x && a.z === b.z);
    if (prior && !(op === "build" && ["glass", "hull"].includes(prior.kind) && ["glass", "hull"].includes(kind)))
      return t("orbitOps.moduleTaken");
    for (const [id, n] of entries(cost(b.kind))) bill[id] = (bill[id] ?? 0) + n;
  }
  if (!free && !fits(s.stock, bill)) return t("orbitOps.lackStock");
  if (!free) pay(s.stock, bill);
  if (found && op === "build") {
    if (!free) for (const [id, n] of entries(cost(found.kind))) s.stock[id] = (s.stock[id] ?? 0) + n;
    s.pieces.splice(s.pieces.indexOf(found), 1);
  }
  s.pieces.push(...batch);
}
export function industry(s: State, dt: number, belt: ReturnType<typeof rocks>, note: (d: Deed) => void) {
  const count = (kind: string) => s.pieces.filter((p) => p.kind === kind).length;
  const own = 6 + 8 * count("solar");
  const lent = Math.floor(Math.max(0, s.beam ?? 0) / dt); // whole MW the crown's prepaid energy covers this step
  s.kw = own + lent;
  s.heat = Math.max(0, s.heat - dt * (0.35 + count("radiator") * 3));
  if (count("scope")) note("scope");
  for (const b of s.pieces) {
    const drone = b.kind === "extractor";
    const recipes = processes[b.kind];
    if (!drone && !recipes) continue;
    const ore = belt[b.target]!;
    const recipe = recipes?.[b.target % recipes.length];
    const item = recipe?.[0] ?? ore.ore,
      bill = recipe?.[1] ?? {};
    if (s.kw < orbitalMW || s.heat >= 100 || !fits(s.stock, bill) || (s.stock[item] ?? 0) > (drone ? 9996 : 9998))
      continue;
    s.kw -= orbitalMW;
    s.heat += dt * 0.8;
    b.cycle +=
      dt /
      (drone ? orbitalSeconds + distance(ore, b.remote ? { x: 0, y: 0, z: 0 } : { ...b, y: 0 }) / 10 : orbitalSeconds);
    if (b.cycle < 1) continue;
    b.cycle = 0;
    pay(s.stock, bill);
    s.stock[item] = (s.stock[item] ?? 0) + (drone ? 3 : 1);
    note(drone ? "rock" : "spacework");
  }
  if (lent) s.beam = (s.beam ?? 0) - Math.max(0, lent - s.kw) * dt; // the station's own power is spent first
}
export function freight(
  s: State,
  all: Map<number, MachineState>,
  dt: number,
  note: (d: Deed) => void,
  orders?: import("../industry/Industry").Industry,
) {
  if (!s.port) return;
  const f = s.freight;
  if (f) {
    f.left = Math.max(0, f.left - dt);
    if (f.left) return;
    const m = all.get(f.store);
    if (f.down && m && isStore(m.type)) {
      const n = Math.min(f.qty, Math.max(0, MACHINES[m.type].capacity - units(m.items)));
      if (n) {
        m.items[f.item] = (m.items[f.item] ?? 0) + n;
        f.qty -= n;
        note("convoy");
      }
      if (f.qty) return;
    } else {
      const used = f.down ? 0 : (orders?.orbit(f.item, f.qty) ?? 0);
      s.stock[f.item] = (s.stock[f.item] ?? 0) + f.qty - used;
      if (!f.down) note("convoy");
    }
    delete s.freight;
    return;
  }
  s.routes = s.routes.filter((r) => isStore(all.get(r.store)?.type));
  if (!s.power || !s.fuel || !s.coolant) return;
  for (const r of s.routes) {
    const m = all.get(r.store);
    if (!m || !isStore(m.type) || Math.hypot(m.x - s.port.x, m.z - s.port.z) > 36) continue;
    const src = r.down ? s.stock : m.items;
    const n = Math.min(
      60,
      src[r.item] ?? 0,
      r.down ? MACHINES[m.type].capacity - units(m.items) : 9999 - (s.stock[r.item] ?? 0),
    );
    if (n <= 0) continue;
    s.fuel--;
    s.coolant--;
    src[r.item]! -= n;
    s.freight = { ...r, qty: n, left: 24 };
    return;
  }
}

export function supply(s: State, all: Map<number, MachineState>) {
  const store = all.get(s.supply ?? -1);
  if (!s.port || !s.supply) return;
  if (!store || !isStore(store.type) || Math.hypot(store.x - s.port.x, store.z - s.port.z) > 36) {
    delete s.supply;
    return;
  }
  let changed = false;
  for (const [key, item] of [
    ["fuel", "fusion_cell"],
    ["coolant", "coolant"],
  ] as const) {
    const n = Math.min(10 - s[key], store.items[item] ?? 0);
    if (n > 0) {
      store.items[item]! -= n;
      s[key] += n;
      changed = true;
    }
  }
  return changed ? store.id : undefined;
}
export function rig(s: State, p: Pilot, belt: ReturnType<typeof rocks>, free: boolean) {
  const r = belt.find((b) => distance(b, p) < b.radius + 5);
  if (!r) return t("orbitOps.nearAsteroid");
  const prior = s.pieces.find((b) => b.remote && b.target === r.id);
  const bill = cost("extractor");
  if (prior) {
    s.pieces.splice(s.pieces.indexOf(prior), 1);
    if (!free) for (const [id, n] of entries(bill)) s.stock[id] = (s.stock[id] ?? 0) + n;
    return;
  }
  if (s.pieces.length >= 128 || (!free && !fits(s.stock, bill))) return t("orbitOps.needFrames");
  if (!free) pay(s.stock, bill);
  s.pieces.push({ x: r.x, z: r.z, target: r.id, rot: 0, kind: "extractor", remote: true, cycle: 0 });
}
