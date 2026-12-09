import { expect, test } from "bun:test";
import type { Inventory } from "../../../src/shared/net/protocol";
import { trainRig } from "../../support/trainRig";

const sum = (inv: Inventory) => Object.values(inv).reduce((n, v) => n + (v ?? 0), 0);

/**
 * A circular line (40 m radius) through four stops: station A (loads, going +Z), a pillar, station B (unloads, on
 * the far side, going −Z) and another pillar back to A.
 */
function loop() {
  const r = trainRig({ train: 1 });
  const a = r.station(0, 0, 0, { items: { circuit: 900 } });
  const p1 = r.pillar(40, 40, Math.PI / 2);
  const b = r.station(80, 0, Math.PI, { trainMode: "unload" });
  const p2 = r.pillar(40, -40, -Math.PI / 2);
  const rails = [r.join(a, p1), r.join(p1, b), r.join(b, p2), r.join(p2, a)];
  return { ...r, a, b, p1, p2, rails };
}

test("on a loop the train runs round the circuit, locomotive first, instead of turning back", () => {
  const r = loop();
  r.say({ t: "train", id: r.a.id, op: "deploy" });
  const [train] = r.trains();
  if (!train) throw new Error("no train");
  const legs: Array<[number, number[], boolean]> = [];
  let seen: unknown = null;
  r.until(() => {
    if (train.leg && train.leg !== seen) {
      seen = train.leg;
      legs.push([train.leg.route.to, train.leg.route.steps.map((s) => s.rail), train.leg.lead]);
    }
    return legs.length === 4 && train.at !== null;
  }, 1200);
  const [r1, r2, r3, r4] = r.rails.map((x) => x.id);
  expect(legs).toEqual([
    [r.b.id, [r1, r2], true],
    [r.a.id, [r3, r4], true],
    [r.b.id, [r1, r2], true],
    [r.a.id, [r3, r4], true],
  ]);
  // Two full wagons delivered so far, none lost.
  expect(sum(r.b.items)).toBe(600);
  expect(sum(r.a.items) + sum(r.b.items) + sum(train.cargo)).toBe(900);
});

test("a route goes through another station on the way when it is not the one it wants", () => {
  const r = trainRig({ train: 1 });
  const a = r.station(0, 0, 0, { items: { coal: 100 } });
  const mid = r.station(0, 40, 0, { trainLine: 2, trainMode: "unload" });
  const b = r.station(0, 80, 0, { trainMode: "unload" });
  r.join(a, mid);
  r.join(mid, b);
  r.say({ t: "train", id: a.id, op: "deploy" });
  const [train] = r.trains();
  r.until(() => train?.at === b.id);
  r.run(5);
  expect([sum(mid.items), sum(b.items)]).toEqual([0, 100]);
});
