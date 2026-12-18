import { expect, test } from "bun:test";
import type { HoloContext } from "../../../src/client/holo/pages/context";
import { FIRST_SELECTION } from "../../../src/client/holo/pages/index";
import { machinePage } from "../../../src/client/holo/pages/machinePage";
import { BATCH_TYPES, type BatchMode, batch } from "../../../src/client/holo/pages/tools/transferBatch";
import { blankMachine } from "../../../src/server/machines/consumers";
import type { MachineType } from "../../../src/shared/data/machines";
import { ASSEMBLING } from "../../../src/shared/data/production/assembling";
import { MANUFACTURING } from "../../../src/shared/data/production/manufacturing";
import { REFINING } from "../../../src/shared/data/production/refining";
import { SMELTING } from "../../../src/shared/data/production/smelting";
import { freshTech } from "../../../src/shared/data/tech";
import type { MachineState } from "../../../src/shared/net/protocol";
import { networkStats } from "../../../src/shared/rules/network";

/** VISTA HOLO starts at x 646: the left column's controls must end before 640; the panel's footer at 680. */
const COLUMN_END = 640;
const PANEL_BOTTOM = 680;

interface Box {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Draw a machine's page over a HoloUI stand-in that records every button and region instead of painting. */
function draw(m: MachineState, pick?: number): Box[] {
  const boxes: Box[] = [];
  const ctx = new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true });
  const ui = new Proxy({ hover: null, ctx } as Record<string, unknown>, {
    get(t, k: string) {
      if (k in t) return t[k];
      return (...a: unknown[]) => {
        const n = (i: number) => Number(a[i]);
        if (k === "button") boxes.push({ id: String(a[0]), x: n(2), y: n(3), w: n(4), h: n(5) });
        if (k === "region") boxes.push({ id: String(a[0]), x: n(1), y: n(2), w: n(3), h: n(4) });
        return k === "wrap" ? n(2) + n(4) : false;
      };
    },
  });
  const c = {
    ui,
    sel: { ...FIRST_SELECTION, page: "machine", machine: m.id },
    inventory: { ferrite_ore: 5, ferrite_ingot: 9, copper_ingot: 9, logs: 697, coal: 40 },
    tech: freshTech(),
    time: 0,
    machineById: (id: number) => (id === m.id ? m : undefined),
    networkOf: () => ({ members: [m], stats: networkStats([m]) }),
    cablesOf: () => [],
    beltsOf: () => [],
    pipesOf: () => [],
  } as unknown as HoloContext;
  if (pick !== undefined) machinePage.click?.(`outlet:${pick}`, c);
  machinePage.draw(c);
  return boxes;
}

const machine = (type: MachineType, recipe: string | null) =>
  blankMachine({ id: 7, type, x: 0, z: 0, rot: 0, hue: 0, node: null, recipe });

const CASES: [MachineType, (string | null)[]][] = [
  ["assembler", [null, ...ASSEMBLING.map((r) => r.id)]],
  ["refinery", [null, ...REFINING.map((r) => r.id)]],
  ["manufacturer", [null, ...MANUFACTURING.map((r) => r.id)]],
  ["smelter", [null, ...SMELTING.map((r) => r.id)]],
];

test("the recipe, load and collect controls stay in the left column, clear of VISTA HOLO and inside the panel", () => {
  const offenders: string[] = [];
  let checked = 0;
  for (const [type, recipes] of CASES)
    for (const recipe of recipes) {
      const left = draw(machine(type, recipe)).filter((b) => /^op:(recipe:|load:|take$)/.test(b.id));
      checked += left.length;
      for (const b of left)
        if (b.x < 0 || b.x + b.w > COLUMN_END || b.y + b.h > PANEL_BOTTOM)
          offenders.push(`${type}/${recipe ?? "—"}: ${b.id} at ${b.x},${b.y} ${b.w}×${b.h}`);
    }
  expect(offenders).toEqual([]);
  expect(checked).toBeGreaterThan(20);
});

test("the assembler offers every recipe (its third one, the energy cell, included) and none overlap", () => {
  const boxes = draw(machine("assembler", null)).filter((b) => b.id.startsWith("op:recipe:"));
  expect(boxes.map((b) => b.id)).toEqual(ASSEMBLING.map((r) => `op:recipe:${r.id}`));
  for (const a of boxes)
    for (const b of boxes)
      if (a !== b) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
  // With one picked, the others stay where they were and the loaders sit below the row.
  const picked = draw(machine("assembler", ASSEMBLING[2]!.id));
  const row = Math.max(...boxes.map((b) => b.y + b.h));
  for (const b of picked.filter((p) => p.id.startsWith("op:load:"))) expect(b.y).toBeGreaterThan(row);
});

const overlap = (a: Box, b: Box) => !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);

test("the LOTE bar sits on the title row of every machine that moves items, clear of everything else, in each lot", () => {
  const offenders: string[] = [];
  const types = [...BATCH_TYPES];
  for (const mode of ["all", "10", "half"] as BatchMode[]) {
    batch.mode = mode;
    for (const type of types)
      for (const recipe of CASES.find(([t]) => t === type)?.[1] ?? [null]) {
        const m = machine(type, recipe);
        Object.assign(m, { standby: true, items: { logs: 30 }, output: { ferrite_ingot: 12 }, stored: 20 });
        const boxes = draw(m);
        const bar = boxes.filter((b) => b.id.startsWith("batch:"));
        if (bar.length !== 5) offenders.push(`${type}: ${bar.length} lot buttons`);
        for (const b of bar) {
          if (b.x < 0 || b.x + b.w > COLUMN_END || b.y + b.h > 168) offenders.push(`${type}: ${b.id} out of place`);
          for (const o of boxes)
            if (o !== b && !o.id.startsWith("batch:") && overlap(b, o)) offenders.push(`${type}: ${b.id} over ${o.id}`);
        }
        for (const b of boxes.filter((o) => /^op:(take|load:|fuel:|store:|withdraw:)/.test(o.id)))
          if (b.x < 0 || b.x + b.w > COLUMN_END || b.y + b.h > PANEL_BOTTOM) offenders.push(`${type}: ${b.id} outside`);
      }
  }
  batch.mode = "all";
  expect(offenders).toEqual([]);
  // The bar's buttons don't overlap each other; machines that move nothing have no bar.
  const bar = draw(machine("assembler", null)).filter((b) => b.id.startsWith("batch:"));
  for (const a of bar) for (const b of bar) if (a !== b) expect(overlap(a, b)).toBe(false);
  expect(draw(machine("pole", null)).some((b) => b.id.startsWith("batch:"))).toBe(false);
});

test("Mk4 fits twelve ports, six filters and priority controls alongside the item chooser", () => {
  const m = machine("storage4", null);
  for (const pick of [undefined, 5]) {
    const boxes = draw(m, pick);
    const ids = boxes.map((b) => b.id);
    expect(ids.filter((id) => id.startsWith("lay:"))).toHaveLength(12);
    expect(ids.filter((id) => id.startsWith("op:priority:"))).toHaveLength(6);
    expect(ids.includes("op:outlet:5:coal")).toBe(pick === 5);
    for (const b of boxes) {
      expect(b.y + b.h).toBeLessThan(PANEL_BOTTOM);
      expect(b.x + b.w).toBeLessThan(1280);
      expect(boxes.filter((o) => o !== b && overlap(o, b)).map((o) => o.id)).toEqual([]);
    }
  }
  const c = { sel: { ...FIRST_SELECTION, machine: m.id }, machineById: () => m } as unknown as HoloContext;
  expect(machinePage.click?.("op:outlet:5:coal", c)).toEqual({
    t: "machine",
    op: "outlet",
    id: m.id,
    port: 5,
    rule: "coal",
  });
  expect(machinePage.click?.("op:priority:5", c)).toEqual({ t: "machine", op: "priority", id: m.id, port: 5 });
});
