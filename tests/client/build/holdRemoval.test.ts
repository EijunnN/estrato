import { expect, test } from "bun:test";
import { HoldTimer } from "../../../src/client/build/HoldRemoval";

const wall = { kind: "structure", id: 2 } as const;
test("a full hold submits once and cannot spill into a second object", () => {
  const h = new HoldTimer();
  expect(h.tick(wall, true, 100)).toBe(0);
  expect(h.tick({ ...wall }, false, 450)).toBe(0.5);
  expect(h.tick(wall, false, 799)).toBeLessThan(1);
  expect(h.tick(wall, false, 800)).toBe(1);
  expect(h.tick(wall, false, 1500)).toBe(0);
  expect(h.tick({ ...wall, id: 3 }, false, 2400)).toBe(0);
  expect(h.tick(wall, true, 3000)).toBe(0);
  expect(h.tick(wall, false, 3820)).toBe(1);
});
test("losing aim, changing kind or cancelling a tool requires a fresh press", () => {
  for (const next of [undefined, { ...wall, id: 3 }, { kind: "machine", id: 2 } as const]) {
    const h = new HoldTimer();
    expect(h.tick(wall, false, 0)).toBe(0);
    h.tick(wall, true, 100);
    expect(h.tick(next, false, 800)).toBe(0);
    expect(h.tick(wall, false, 1500)).toBe(0);
  }
});
