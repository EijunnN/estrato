import { afterAll, beforeAll, expect, test } from "bun:test";
import * as THREE from "three";

import { GHOST_TTL, RemoteGhosts } from "../../../src/client/machines/RemoteGhosts";

// A canvas stand-in for the name label, only during the test (bun has no DOM); the machine model is a bare group.
const g = globalThis as { document?: unknown };
const realDocument = g.document;
beforeAll(() => {
  g.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => null }) };
});
afterAll(() => {
  g.document = realDocument;
});

test("a teammate's build preview that stops being updated is removed after 1.5 s; updates keep it", () => {
  const ground = { height: () => 0 } as never;
  const view = () => ({ group: new THREE.Group(), apply: () => {}, dispose: () => {} });
  const ghosts = new RemoteGhosts(ground, (id) => ({ id, name: `P${id}`, hue: 200 }), view);
  const pole = { item: "pole" as const, x: 4, z: 2, rot: 0, ok: false };
  ghosts.set(2, pole);
  ghosts.set(3, pole);
  expect(GHOST_TTL).toBe(1.5);
  for (let t = 0; t < 1.4; t += 0.1) {
    ghosts.update(0.1);
    ghosts.set(3, { ...pole, x: 4 + t }); // player 3 keeps moving theirs
  }
  expect([ghosts.has(2), ghosts.has(3)]).toEqual([true, true]);
  ghosts.update(0.2); // 1.6 s without news from player 2 (a lost clear, a closed tab)
  expect([ghosts.has(2), ghosts.has(3)]).toEqual([false, true]);
  expect(ghosts.group.children.length).toBe(1);
  ghosts.set(3, { ...pole, item: null });
  expect(ghosts.has(3)).toBe(false);
  expect(ghosts.group.children.length).toBe(0);
});
