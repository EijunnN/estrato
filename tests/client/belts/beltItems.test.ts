import { expect, test } from "bun:test";
import { BeltItems } from "../../../src/client/belts/BeltItems";
import type { BeltItem } from "../../../src/shared/net/protocol";
import { beltPath } from "../../../src/shared/rules/beltCurve";
import { BELT } from "../../../src/shared/rules/belts";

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
