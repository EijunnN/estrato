import { expect, test } from "bun:test";
import { Journal } from "../../../src/client/industry/journal/Journal";
import type { Session } from "../../../src/client/session/Session";
import { fresh, type Report } from "../../../src/shared/industry/state";

test("the local log starts only after consent and stays erased after blur and disconnect", () => {
  const data = new Map<string, string>();
  const store = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  };
  const win = Object.assign(new EventTarget(), { setInterval });
  const doc = Object.assign(new EventTarget(), { hidden: false, hasFocus: () => true });
  const undo: Array<() => void> = [];
  const disconnected: Array<() => void> = [];
  const s = {
    room: "Moon",
    self: { name: "Ada" },
    map: { world: { seed: 15 } },
    industry: { ...fresh(), active: true, streak: 1 },
    net: { on: (_: string, fn: () => void) => disconnected.push(fn) },
  } as unknown as Session;
  try {
    for (const [key, value] of Object.entries({ window: win, document: doc, localStorage: store })) {
      const old = Object.getOwnPropertyDescriptor(globalThis, key);
      Object.defineProperty(globalThis, key, { value, configurable: true });
      undo.push(() => {
        if (old) Object.defineProperty(globalThis, key, old);
        else Reflect.deleteProperty(globalThis, key);
      });
    }
    const j = new Journal(s);
    const report = { ...s.industry, received: true, streak: 0 } as Report;
    j.report(report);
    expect(j.data).toBeUndefined();
    expect(data.size).toBe(0);
    j.enable();
    expect(data.size).toBe(1);
    j.report(report);
    win.dispatchEvent(new Event("blur"));
    expect(new Journal({ ...s, self: { ...s.self, name: "Bruno" } }).data).toBeUndefined();
    expect(new Journal(s).data).toMatchObject({ broken: 1, first: 0 });
    for (const disconnect of disconnected) disconnect();
    const next = new Journal(s);
    next.clear();
    win.dispatchEvent(new Event("blur"));
    for (const disconnect of disconnected) disconnect();
    expect(data.size).toBe(0);
    expect(next.data).toBeUndefined();
  } finally {
    for (const disconnect of disconnected) disconnect();
    for (const restore of undo) restore();
  }
});
