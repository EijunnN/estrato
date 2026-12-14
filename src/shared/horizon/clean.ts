import { freshGrid, type Grid, isPart, PART_IDS, PARTS, SECTORS, type Sector } from "./corona";
import { type Dawn, freshDawn, type Summary } from "./dawn";

const num = (v: unknown, d: number, lo = 0, hi = Number.MAX_SAFE_INTEGER) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
/** A saved crown made safe: six sectors, levels within their maximum, nothing running that cannot run. */
export function cleanGrid(raw: unknown): Grid {
  const g = freshGrid();
  if (!raw || typeof raw !== "object") return g;
  const r = raw as Partial<Grid>;
  g.buffer = num(r.buffer, 0, 0, 20000);
  g.rx = Math.floor(num(r.rx, 0, 0, 3));
  for (let i = 0; i < SECTORS; i++) {
    const from = (Array.isArray(r.sectors) ? r.sectors[i] : undefined) as Partial<Sector> | undefined;
    if (!from || typeof from !== "object") continue;
    const s = g.sectors[i]!;
    for (const p of PART_IDS) s[p] = Math.floor(num(from[p], 0, 0, PARTS[p].max));
    s.heat = num(from.heat, 0, 0, 120);
    s.wear = num(from.wear, 0, 0, 1);
    s.up = num(from.up, 0);
    s.cool = from.cool !== false;
    s.on = from.on === true && !!(s.spine && s.arc && s.converter);
    if (!s.on && (from.fault === "thermal" || from.fault === "unstable" || from.fault === "starved"))
      s.fault = from.fault;
  }
  if (Array.isArray(r.jobs))
    for (const j of r.jobs.slice(0, 3))
      if (isPart(j?.part) && Number.isInteger(j.sector) && j.sector >= 0 && j.sector < SECTORS)
        g.jobs.push({ sector: j.sector, part: j.part, left: num(j.left, 40, 0, 40) });
  if (r.set && typeof r.set === "object")
    for (const [k, v] of Object.entries(r.set).slice(0, 64))
      if (/^\d+$/.test(k) && Array.isArray(v)) g.set[k] = [num(v[0], 50, 0, 50), Math.floor(num(v[1], 2, 1, 3))];
  return g;
}
export function cleanDawn(raw: unknown): Dawn {
  const d = freshDawn();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<Dawn>;
  d.coolS = num(r.coolS, 0, 0, 600);
  d.flowS = num(r.flowS, 0, 0, 600);
  d.at = num(r.at, 0);
  d.done = r.done === true;
  if (!d.done && !d.at && Array.isArray(r.armed)) d.armed = [0, 1, 2].map((i) => num(r.armed?.[i], 0));
  if (Array.isArray(r.by)) d.by = [0, 1, 2].map((i) => String(r.by?.[i] ?? "").slice(0, 24));
  const s = r.summary as Partial<Summary> | undefined;
  if (d.done && s && typeof s === "object") {
    const keys = [
      "clock",
      "data",
      "probesLost",
      "trips",
      "freight",
      "rescues",
      "deliveredMJ",
      "peakKW",
      "arcs",
      "blocks",
      "receivers",
    ] as const;
    const out = Object.fromEntries(keys.map((k) => [k, num(s[k], 0)])) as Omit<Summary, "crew">;
    d.summary = { ...out, crew: Array.isArray(s.crew) ? s.crew.slice(0, 16).map((n) => String(n).slice(0, 24)) : [] };
  }
  return d;
}
