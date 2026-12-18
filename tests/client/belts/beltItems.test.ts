import { expect, test } from "bun:test";
import { BeltItems } from "../../../src/client/belts/BeltItems";
import type { BeltItem } from "../../../src/shared/net/protocol";
import { beltPath } from "../../../src/shared/rules/beltCurve";
import { BELT } from "../../../src/shared/rules/belts";
import { buildRig } from "../../support/buildRig";

const path = beltPath({ x: 0, y: 1, z: 0, dx: 1, dz: 0 }, { x: 12, y: 1, z: 0, dx: -1, dz: 0 }, { height: () => 0 });
const LENGTH = path.length;

/**
 * A server belt in miniature (as BeltSim moves it): items at belt speed, never
 * closer than the spacing, the head leaving when `deliver()` says so, a new
 * item loaded whenever the start is clear. Snapshots go to the client every
 * 0.3 s, rounded to the centimeter; the client draws at 60 fps in between.
 */
function run(seconds: number, deliver: (t: number) => boolean) {
  const view = new BeltItems();
  const items: BeltItem[] = [];
  let nextId = 1;
  for (let d = LENGTH; d >= 0; d -= BELT.ITEM_SPACING) items.push({ id: nextId++, item: "coal", d }); // dense, head at the end
  const send = () =>
    view.sync(
      1,
      items.map((it) => ({ ...it, d: Math.round(it.d * 100) / 100 })),
    );
  send();
  const shown = new Map<number, number>();
  let backwards = 0;
  let worst = 0;
  const dt = 1 / 60;
  for (let t = 0, flush = 0; t < seconds; t += dt) {
    let limit = LENGTH;
    for (const it of items) {
      it.d = Math.min(it.d + BELT.SPEED * dt, limit);
      limit = it.d - BELT.ITEM_SPACING;
    }
    if (items[0] && items[0].d >= LENGTH - 1e-6 && deliver(t)) items.shift();
    const tail = items.at(-1);
    if (!tail || tail.d >= BELT.ITEM_SPACING) items.push({ id: nextId++, item: "coal", d: 0 });
    flush += dt;
    if (flush >= 0.3) {
      flush = 0;
      send();
    }
    view.update(dt, () => ({ path, length: LENGTH, speed: BELT.SPEED }));
    for (const [id, d] of view.positions(1)) {
      const before = shown.get(id);
      if (before !== undefined && d < before - 1e-9) backwards++;
      shown.set(id, d);
    }
    for (const it of items) worst = Math.max(worst, Math.abs((shown.get(it.id) ?? it.d) - it.d));
  }
  return { backwards, worst };
}

test("items on a dense moving belt never slide back when the head leaves between snapshots", () => {
  const r = run(20, () => true);
  expect(r.backwards).toBe(0);
  expect(r.worst).toBeLessThan(1);
});

test("a jammed belt letting one item out at a time moves each item only forward", () => {
  let last = -1;
  const r = run(20, (t) => {
    if (t < 3 || t - last < 0.9) return false; // full destination, then room for one item now and then
    last = t;
    return true;
  });
  expect(r.backwards).toBe(0);
  expect(r.worst).toBeLessThan(1);
});

test("a fresh isolated item appears at the mouth and smoothly catches up without resetting existing cargo", () => {
  const view = new BeltItems();
  const first = { id: 1, item: "coal" as const, d: 9 };
  view.sync(1, [first], LENGTH);
  expect(view.positions(1).get(1)).toBe(9);
  const second = { id: 2, item: "coal" as const, d: 0.375 };
  view.sync(1, [first, second], LENGTH);
  expect(view.positions(1).get(2)).toBe(0);
  let last = 0;
  for (let i = 0; i < 60; i++) {
    view.update(1 / 60, () => ({ path, length: LENGTH, speed: BELT.SPEED }));
    const d = view.positions(1).get(2)!;
    expect(d).toBeGreaterThan(last);
    expect(d - last).toBeLessThan(0.034);
    last = d;
  }
  expect(last).toBeCloseTo(0.375 + BELT.SPEED);
});

test("intermittent cargo crosses both spans of a supported belt under real batched server updates", () => {
  const {
    build: { machines: m, belts },
  } = buildRig();
  const source = m.add("storage", 0, 0, 0, 0, null);
  const support = m.add("support", 12, 0, 0, 0, null);
  const sink = m.add("storage", 24, 0, 0, 0, null);
  for (const [from, to] of [
    [source, support],
    [support, sink],
  ] as const) {
    belts.add({ from: from.id, fromPort: 1, to: to.id, toPort: 0 }, LENGTH, 6);
  }
  const view = new BeltItems();
  for (const b of belts.list()) view.sync(b.id, b.items, b.length);
  const seen = new Map<number, number>();
  const starts: number[] = [];
  for (let tick = 0; tick < 500; tick++) {
    if (tick === 0 || tick === 80) source.items.coal = 1;
    for (const b of belts.tick(0.05)) view.sync(b.id, b.items, b.length);
    for (let frame = 0; frame < 3; frame++) {
      view.update(1 / 60, () => ({ path, length: LENGTH, speed: BELT.SPEED }));
      for (const b of belts.all.values()) {
        for (const [id, d] of view.positions(b.id)) {
          const prev = seen.get(id);
          if (prev === undefined) starts.push(d);
          else if (d < prev || d - prev > 0.034) throw Error(`jump from ${prev} to ${d}`);
          seen.set(id, d);
        }
      }
    }
  }
  expect(starts).toHaveLength(4);
  expect(Math.max(...starts)).toBeLessThan(0.034);
  expect(Math.min(...seen.values())).toBeGreaterThan(LENGTH - 0.1);
  expect(sink.items.coal).toBe(2);
});
