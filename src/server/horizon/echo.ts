import type { ITEMS } from "../../shared/data/items";
import { ECHO, SLOTS } from "../../shared/horizon/catalog";
import type { HorizonCommand, HState } from "../../shared/horizon/model";
import { EPOCH, lensTarget, matchingDelay, reading, STORM } from "../../shared/horizon/sim";
import { fits, pay } from "../../shared/orbit/catalog";
import type { State } from "../../shared/orbit/model";

/** How far the observatory's dials are from the lensed image now (0: on it). */
export const lensError = (h: HState, seed: number) => {
  const t = lensTarget(seed, h.clock);
  return Math.hypot(h.az - t.az, h.el - t.el);
};
/** The lens holds the image: by hand, or by the servo once it is fitted and on. */
export const locked = (h: HState, seed: number) => h.auto || lensError(h, seed) < ECHO.LOCK;
export const alive = (h: HState) => h.probes.filter((p) => p.health > 0);
/** Bearings with a live probe: the network needs all three for a baseline. */
export const bearings = (h: HState) => new Set(alive(h).map((p) => p.slot >> 1)).size;
export const epochOf = (h: HState) => Math.floor(h.clock / EPOCH) + h.salt;
const has = (o: State, kind: string) => o.pieces.some((b) => b.kind === kind);
const give = (o: State, item: keyof typeof ITEMS, n: number) => {
  o.stock[item] = Math.min(9999, (o.stock[item] ?? 0) + n);
};

/** One order from the observatory console; the reason it was refused, or nothing when done. */
export function echoCommand(h: HState, o: State, seed: number, m: HorizonCommand, free: boolean) {
  if (!free && !has(o, "scope")) return "Construye el observatorio en la estación";
  const i = m.index;
  if (m.op === "lens") {
    const step = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.min(0.1, Math.max(-0.1, v)) : 0);
    h.az = Math.min(1, Math.max(0, h.az + step(m.x)));
    h.el = Math.min(1, Math.max(0, h.el + step(m.y)));
    h.auto = false; // a hand on the dials takes the servo off
    return;
  }
  if (m.op === "auto") {
    if (h.lens < 1) return "Completa la alineación manual antes de automatizarla";
    if (!h.servo) {
      if (!free && !fits(o.stock, ECHO.AUTO)) return "El servo necesita 1 sensor de singularidad en el almacén orbital";
      if (!free) pay(o.stock, ECHO.AUTO);
      h.servo = true;
    }
    h.auto = !h.auto;
    return;
  }
  if (m.op === "probe" || m.op === "recover") {
    if (typeof i !== "number" || !Number.isInteger(i) || i < 0 || i >= SLOTS) return "Órbita de sonda desconocida";
    const at = h.probes.findIndex((p) => p.slot === i);
    if (m.op === "recover") {
      if (at < 0) return "No hay ninguna sonda en esa órbita";
      const [p] = h.probes.splice(at, 1);
      // A probe that still answers comes back whole; a dead one leaves only its alloy.
      if (!free) give(o, p!.health > 0 ? "deep_probe" : "orbital_alloy", 1);
      return;
    }
    if (at >= 0) return "Esa órbita ya tiene una sonda: recupérala para sustituirla";
    if (!free && (o.stock.deep_probe ?? 0) < 1) return "Falta una sonda de campo en el almacén orbital";
    if (!free) o.stock.deep_probe = (o.stock.deep_probe ?? 0) - 1;
    h.probes.push({ slot: i, health: 1, data: 0 });
    return;
  }
  if (m.op === "correlate") {
    if (h.route) return "La órbita de trabajo ya está fijada";
    if (!free && !has(o, "lab")) return "La correlación necesita un laboratorio orbital";
    if (h.lens < 1 || h.net < 1) return "Completa antes la alineación de la lente y la red de sondas";
    if (!locked(h, seed)) return "La lente ha perdido la imagen: realinéala o activa el servo";
    if (bearings(h) < 3) return "La red necesita una sonda viva en cada rumbo";
    if (h.clock < h.hold) return "Recalculando: espera unos segundos";
    if (!free && (o.stock.field_data ?? 0) < ECHO.PICK_DATA) return `Faltan datos de campo (${ECHO.PICK_DATA})`;
    const right = i === matchingDelay(seed, epochOf(h));
    if (!free) o.stock.field_data = (o.stock.field_data ?? 0) - (right ? ECHO.PICK_DATA : ECHO.MISS_DATA);
    if (!right) {
      h.hold = h.clock + 4;
      return "Las trazas no coinciden: prueba otro retardo";
    }
    h.corr++;
    h.salt++; // a new pair of traces at once
    return;
  }
  return "Orden desconocida";
}

/** `dt` seconds of the investigation: alignment held, probes wearing and reporting, coverage. True when the route opens. */
export function echoTick(h: HState, o: State, seed: number, dt: number): boolean {
  const r = reading(seed, h.clock);
  if (h.lens < 1 && has(o, "scope")) {
    const e = lensError(h, seed);
    if (e < ECHO.LOCK) h.lens = Math.min(1, h.lens + dt / ECHO.LENS_S);
    else if (e < ECHO.NEAR) h.lens = Math.min(1, h.lens + dt / (ECHO.LENS_S * 4));
  }
  let inner = 0;
  for (const p of h.probes) {
    if (p.health <= 0) continue;
    const far = p.slot & 1;
    const wear = far ? 0.004 * Math.max(0, r.activity - STORM) : (0.4 + 1.2 * r.distortion) / ECHO.INNER_LIFE;
    p.health = Math.max(0, p.health - wear * dt);
    if (p.health <= 0) {
      h.ledger.probesLost++;
      continue;
    }
    if (!far) inner++;
    p.data += dt / ECHO.DATA_S[far]!;
    if (p.data >= 1 && (o.stock.field_data ?? 0) < 9999) {
      p.data -= 1;
      give(o, "field_data", 1);
      h.ledger.data++;
    }
  }
  if (h.net < 1 && bearings(h) >= 3) h.net = Math.min(1, h.net + (dt / ECHO.NET_S) * (1 + 0.25 * inner));
  if (!h.route && h.lens >= 1 && h.net >= 1 && h.corr >= ECHO.PICKS) {
    h.route = true;
    return true;
  }
  return false;
}
