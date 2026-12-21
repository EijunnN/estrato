interface Visit {
  start: number;
  end: number;
  from: number;
  to: number;
  seconds: number;
}
export interface History {
  visits: Visit[];
  count: number;
  solo: number;
  coop: number;
  phases: number[];
  broken: number;
  projects: number;
  first?: number;
}
export function blank(): History {
  return { visits: [], count: 0, solo: 0, coop: 0, phases: Array(10).fill(0), broken: 0, projects: 0 };
}
const valid = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0;
export function read(raw: string | null): History | undefined {
  if (!raw) return;
  try {
    const h: History = JSON.parse(raw);
    if (
      ![h.count, h.solo, h.coop, h.projects, h.broken, h.first ?? 0].every(valid) ||
      !Array.isArray(h.phases) ||
      h.phases.length !== 10 ||
      !h.phases.every(valid)
    )
      return;
    if (
      Array.isArray(h.visits) &&
      h.visits.length <= 20 &&
      h.visits.every((v) => [v.start, v.end, v.from, v.to, v.seconds].every(valid))
    )
      return h;
  } catch {}
}
export function activeSeconds(now: number, previous: number, activity: number, visible: boolean) {
  if (!visible || now - previous > 5000) return 0;
  return Math.max(0, Math.min(now, activity + 60000) - previous) / 1000;
}
export function record(h: History, phase: number, now: number, dt: number, coop: boolean, join: boolean) {
  const last = h.visits.at(-1);
  if (join || !last || now - last.end > 1800000) {
    h.visits.push({ start: now, end: now, from: phase, to: phase, seconds: 0 });
    if (h.visits.length > 20) h.visits.shift();
    h.count++;
  }
  const visit = h.visits.at(-1)!;
  visit.end = now;
  visit.to = phase;
  visit.seconds += dt;
  h[coop ? "coop" : "solo"] += dt;
  h.phases[phase] += dt;
}
