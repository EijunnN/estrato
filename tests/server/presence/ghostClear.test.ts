import { expect, test } from "bun:test";
import { TeamSignals } from "../../../src/server/presence/TeamSignals";
import type { ServerMsg } from "../../../src/shared/net/protocol";
import { buildRig } from "../../support/buildRig";

type Ghost = Extract<ServerMsg, { t: "ghost" }>;
const ghostsIn = (sent: ServerMsg[]) => sent.filter((m): m is Ghost => m.t === "ghost");

test("a cleared preview 10 ms after an update still goes out (the 50 ms limit only holds back updates)", () => {
  const sent: ServerMsg[] = [];
  const signals = new TeamSignals((m) => sent.push(m));
  const pole = { item: "pole" as const, x: 3, z: 4, rot: 0, ok: false };
  signals.ghost(1, pole, 1000);
  signals.ghost(1, { ...pole, x: 5 }, 1010); // an update inside 50 ms: held back
  signals.ghost(1, { ...pole, item: null }, 1010); // the clear: never
  expect(ghostsIn(sent).map((g) => [g.player, g.item, g.x])).toEqual([
    [1, "pole", 3],
    [1, null, 0],
  ]);
  // Cleared, the next preview goes out at once; another player has their own limit.
  signals.ghost(1, pole, 1015);
  signals.ghost(2, pole, 1016);
  signals.ghost(1, { ...pole, item: "nope" } as never, 1020); // not a machine: a clear too
  expect(
    ghostsIn(sent)
      .slice(2)
      .map((g) => [g.player, g.item]),
  ).toEqual([
    [1, "pole"],
    [2, "pole"],
    [1, null],
  ]);
});

test("placing the last pole clears its preview for everyone, without waiting for the builder's own clear", () => {
  const { build, p, sent } = buildRig({ pole: 2 });
  build.handle(p, { t: "ghost", item: "pole", x: 3, z: 3, rot: 0, ok: true });
  build.handle(p, { t: "build", item: "pole", x: 3, z: 3, rot: 0 });
  expect(p.inventory.pole).toBe(1);
  expect(ghostsIn(sent).map((g) => g.item)).toEqual(["pole"]); // one left: the preview stays
  build.handle(p, { t: "build", item: "pole", x: -3, z: -3, rot: 0 });
  expect(p.inventory.pole ?? 0).toBe(0);
  const last = sent.findLastIndex((m) => m.t === "machines");
  expect(last).toBeGreaterThan(-1);
  expect(sent.slice(last)).toContainEqual({ t: "ghost", player: p.info.id, item: null, x: 0, z: 0, rot: 0, ok: false });
});
