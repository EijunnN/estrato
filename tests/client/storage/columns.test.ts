import { expect, test } from "bun:test";
import type { HoloContext, HoloPointer } from "../../../src/client/holo/pages/context";
import { storagePanel } from "../../../src/client/holo/pages/machine/storage";
import { machinePage } from "../../../src/client/holo/pages/machinePage";
import { blankMachine } from "../../../src/server/machines/consumers";
import { ITEMS } from "../../../src/shared/data/items";

test("both storage columns scroll independently, transfer the final item and clamp when stock disappears", () => {
  const keys = Object.keys(ITEMS).slice(0, 19);
  const inventory = Object.fromEntries(keys.map((k) => [k, 1]));
  const m = blankMachine({ id: 9, type: "storage", x: 0, z: 0, rot: 0, hue: 0, node: null, recipe: null });
  m.items = { ...inventory };
  const ids: string[] = [];
  const ui = new Proxy(
    { button: (id: string) => ids.push(id) },
    {
      get(target, k) {
        return k === "button" ? target.button : () => false;
      },
    },
  );
  const c = { ui, sel: { machine: m.id }, inventory, machineById: () => m } as unknown as HoloContext;
  const draw = () => {
    ids.length = 0;
    storagePanel(c, m);
  };
  const wheel = (x: number, wheel: number) => machinePage.pointer?.(c, { x, y: 430, wheel } as HoloPointer)?.redraw;
  draw();
  const last = `op:store:${keys[18]}`;
  expect(ids).not.toContain(last);
  expect(wheel(450, 30)).toBe(true);
  draw();
  expect(ids).toContain(last);
  expect(ids).toContain(`op:withdraw:${keys[0]}`);
  expect(machinePage.click(last, c)).toMatchObject({ op: "store", item: keys[18] });
  machinePage.click("outlet:stored:down", c);
  draw();
  expect(ids).toContain(`op:withdraw:${keys[8]}`);
  expect(ids).toContain(last);
  expect(wheel(80, 30)).toBe(true);
  draw();
  expect(ids).toContain(`op:withdraw:${keys[18]}`);
  for (const key of keys.slice(3)) inventory[key] = 0;
  draw();
  expect(ids).toContain(`op:store:${keys[0]}`);
  expect(ids).not.toContain(last);
  expect(wheel(450, 1)).toBe(false);
  machinePage.click("outlet:0", c);
  expect(wheel(80, -1)).toBeUndefined();
});
