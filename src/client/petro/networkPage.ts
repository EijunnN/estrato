import { ITEMS } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { FLUIDS } from "../../shared/fluids/kinds";
import { circuitStats, type NetState, type NetStats } from "../../shared/fluids/stats";
import { laneOf, lanesOf } from "../../shared/fluids/taps";
import { type Circuit, circuits, nodeKey } from "../../shared/fluids/topology";
import { GRADES, limit, pipeItem } from "../../shared/hydraulics/lines";
import { t } from "../../shared/i18n/t";
import type { MachineState, PipeState } from "../../shared/net/protocol";
import { C } from "../holo/HoloUI";
import { label } from "../holo/pages/chrome";
import type { HoloContext, Page } from "../holo/pages/context";
import { portRows } from "../holo/pages/machine/belts";

const TONE: Record<
  NetState,
  [key: "petro.netOk" | "petro.netFull" | "petro.netShort" | "petro.netBlocked", color: string]
> = {
  ok: ["petro.netOk", C.ok],
  full: ["petro.netFull", C.amber],
  short: ["petro.netShort", C.amber],
  blocked: ["petro.netBlocked", C.bad],
};
const litres = (n: number) => `${Math.round(n).toLocaleString("es")} L`;
const flow = (n: number) => `${Math.round(n)} L/min`;

/** Everything piped to `m`, found by walking its pipes: the machines and pipes of its circuits. */
function reach(c: HoloContext, m: MachineState) {
  const machines = new Map<number, MachineState>([[m.id, m]]);
  const pipes = new Map<number, PipeState>();
  const queue = [m.id];
  for (let i = 0; i < queue.length; i++)
    for (const p of c.pipesOf(queue[i] ?? -1)) {
      pipes.set(p.id, p);
      for (const id of [p.a, p.b]) {
        const other = machines.has(id) ? undefined : c.machineById(id);
        if (!other) continue;
        machines.set(id, other);
        queue.push(id);
      }
    }
  return { machines, pipes: [...pipes.values()] };
}

/** The circuits on each flange of `m` that has a pipe, with the flange they hang from. */
export function circuitsOf(c: HoloContext, m: MachineState): Array<{ lane: number; net: Circuit; stats: NetStats }> {
  const { machines, pipes } = reach(c, m);
  const all = circuits(machines, pipes);
  const height = (node: number) => machines.get(Math.floor(node / 8))?.y ?? 0;
  const out: Array<{ lane: number; net: Circuit; stats: NetStats }> = [];
  for (const lane of lanesOf(m.type)) {
    const net = all.find((x) => x.edges.length > 0 && x.nodes.includes(nodeKey(m.id, lane)));
    if (net && !out.some((o) => o.net === net)) out.push({ lane, net, stats: circuitStats(net, machines, height) });
  }
  return out;
}

function card(c: HoloContext, s: NetStats, x: number, y: number, w: number, title: string) {
  const { ui } = c;
  const [key, color] = TONE[s.state];
  const kind = s.fluid ? FLUIDS[s.fluid] : null;
  ui.fill(x, y, w, 184, "rgba(79,224,255,0.05)");
  ui.fill(x, y, 5, 184, kind?.color ?? C.dim);
  ui.text(title, x + 16, y + 18, { size: 15, bold: true, color: kind?.color ?? C.dim, maxW: w - 150 });
  ui.text(t(key), x + w - 12, y + 18, { size: 15, bold: true, align: "right", color });
  const head =
    s.head === Number.POSITIVE_INFINITY ? t("petro.netFree") : t("petro.netMeters", { m: Math.round(s.head) });
  const neck = s.neck
    ? t("petro.netAt", { g: s.neck.grade ?? 1, pct: Math.round((s.neck.flow / limit(s.neck.grade)) * 100) })
    : t("petro.netNone");
  const list: Array<[string, string, string?]> = [
    [t("petro.netMade"), `${flow(s.made)} / ${flow(s.capacity)}`],
    [t("petro.netUsed"), flow(s.used), s.used > s.made + 0.5 ? C.amber : undefined],
    [t("petro.netFlow"), flow(s.flow)],
    [t("petro.netStored"), `${litres(s.stored)} / ${litres(s.stored + s.room)}`],
    [t("petro.netHead"), head],
    [t("petro.netNeck"), neck, s.neck ? C.amber : undefined],
    [t("petro.netMachines"), `${s.machines} · ${t("petro.netPipes", { n: s.pipes, m: Math.round(s.metres) })}`],
  ];
  list.forEach(([k, v, tone], i) => {
    const row = y + 44 + i * 20;
    ui.text(k, x + 16, row, { size: 13, color: C.dim });
    ui.text(v, x + w - 12, row, { size: 13, bold: true, align: "right", color: tone ?? C.text, maxW: w - 180 });
    ui.fill(x + 16, row + 9, w - 28, 1, C.faint);
  });
}

/**
 * The middle column of a G11 machine: each flange with what its pipe carries and a button to take the pipe up, then
 * the pipe grades to lay a new one from a free flange. (Belts are laid in the world, aiming at a mouth.)
 */
export function pipeRows(c: HoloContext, m: MachineState) {
  const { ui } = c;
  const list = c.pipesOf(m.id);
  const max = MACHINES[m.type].pipeLinks;
  const belts = MACHINES[m.type].ports.length;
  if (belts) {
    const show = c.sel.petroBelts === m.id;
    ui.button(
      "petro:belts",
      show
        ? t("holoMachineMore.pipeCount", { n: list.length, max })
        : t("holoMachine.beltsCount", { n: c.beltsOf(m.id).length, max: belts }),
      652,
      602,
      250,
      30,
      true,
      C.cyan,
      13,
    );
    if (show) return portRows(c, m, 652, 406, 250);
  }
  label(ui, t("holoMachineMore.pipeCount", { n: list.length, max }), 652, 384);
  list.forEach((p, i) => {
    const y = 396 + i * 23;
    const slot = (p.a === m.id ? p.aSlot : p.bSlot) ?? 0;
    const kind = p.fluid ? FLUIDS[p.fluid].upper : "—";
    const arrow = !p.flow ? "·" : (p.a === m.id) !== !!p.rev ? "→" : "←";
    const text = `${arrow} ${max > 1 ? `${slot + 1} · ` : ""}${kind} · Mk.${p.grade ?? 1} · ${Math.round(p.flow * 60)}/${limit(p.grade) * 60}`;
    const full = p.flow >= limit(p.grade) - 0.01;
    ui.text(text, 652, y + 11, {
      size: 12,
      maxW: 196,
      color: full ? C.amber : p.fluid ? FLUIDS[p.fluid].color : C.text,
    });
    ui.button(`unpipe:${p.id}`, "✕", 856, y, 46, 20, true, C.amber, 12);
  });
  const y = 400 + list.length * 23;
  if (list.length < max)
    GRADES.forEach((g, i) => {
      const have = c.inventory[pipeItem(g)] ?? 0;
      ui.button(`pipe:${g}`, `Mk.${g} ×${have}`, 652 + i * 63, y, 60, 24, have > 0, ITEMS[pipeItem(g)].color, 11);
    });
  ui.button("petro:net", t("petro.netTitle"), 652, y + 30, 250, 24, list.length > 0, C.cyan, 12);
}

/**
 * RED HIDRÁULICA: every circuit the selected machine is on, one card each (a refinery's flanges are separate
 * circuits): what is made, asked for and really flowing, what its tanks hold, how high its pressure reaches, where
 * its bottleneck is, and one word in color for how it is doing. Worked out here from what the client already knows.
 */
export const networkPage: Page = {
  draw(c) {
    const { ui } = c;
    const m = c.sel.machine === null ? undefined : c.machineById(c.sel.machine);
    ui.button("tab:machine", "‹", 36, 100, 44, 36, true, C.cyan, 22);
    ui.text(t("petro.netTitle"), 96, 124, { size: 30, bold: true });
    if (!m) return;
    label(ui, `${MACHINES[m.type].name.toUpperCase()} #${m.id}`, 96, 152);
    const nets = circuitsOf(c, m);
    if (!nets.length) return void ui.text(t("petro.netNoPipe"), 36, 220, { size: 22, color: C.amber });
    const ports = MACHINES[m.type].fluidPorts ?? [];
    nets.slice(0, 6).forEach(({ lane, stats, net }, i) => {
      const [x, y] = [36 + (i % 3) * 406, 176 + Math.floor(i / 3) * 192];
      const slot = ports.findIndex((p, k) => (p.lane ?? k) === lane);
      const local = net.pipes.filter((p) => p.flow > 0 && (p.a === m.id || p.b === m.id));
      const out = local.some((p) => (p.a === m.id) !== !!p.rev),
        incoming = local.some((p) => (p.a === m.id) === !!p.rev);
      const arrow = out ? (incoming ? "↔" : "→") : incoming ? "←" : "";
      const name = `${arrow} ${stats.fluid ? FLUIDS[stats.fluid].upper : "—"}`;
      card(c, stats, x, y, 394, ports.length > 1 && laneOf(m.type, slot) === lane ? `${slot + 1} · ${name}` : name);
    });
  },
  click: () => null,
};

/** Clicks of the G11 panels that are not plain machine ops: valve limits, tank locks and alarms, the network view. */
export function petroClick(id: string, m: number, c?: HoloContext) {
  const [kind, op, a, b] = id.split(":");
  if (kind !== "petro") return undefined;
  if (op === "belts" && c) c.sel.petroBelts = c.sel.petroBelts === m ? undefined : m;
  if (op === "net" && c) c.sel.page = "network";
  if (op === "limit") return { t: "machine" as const, id: m, op: "limit" as const, count: Number(a) };
  if (op === "lock") return { t: "machine" as const, id: m, op: "lock" as const, recipe: a === "none" ? "" : a };
  if (op === "alarm") return { t: "machine" as const, id: m, op: "alarm" as const, port: Number(a), count: Number(b) };
  return null;
}
