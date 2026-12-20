import { expect, test } from "bun:test";
import { move } from "../../../src/server/orbit/motion";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { through } from "../../../src/shared/industry/contracts";
import { orbitalPhase } from "../../../src/shared/orbit/catalog";
import { FLIGHT, flightPosition, initial, pilot, rocks } from "../../../src/shared/orbit/model";
import { campaignRig } from "../../support/campaignRig";
import { createRoom } from "../../support/roomHarness";

test("Both cameras use the same continuous path, including parked craft", () => {
  const s = initial();
  expect(flightPosition(s)).toBe(0);
  s.time = FLIGHT;
  expect(flightPosition(s)).toBe(0);
  s.time = 1;
  expect(flightPosition(s)).toBe(27);
  s.up = true;
  s.time = 0;
  expect(flightPosition(s)).toBe(28);
  s.time = 28;
  expect(flightPosition(s)).toBe(28);
  s.time = 1;
  expect(flightPosition(s)).toBe(1);
});
test("Four passengers, one observer, interrupted ascent and round trip with a single fuel charge", () => {
  const db = new RoomStore(":memory:");
  const a = createRoom("flight", db);
  const [first, ...rest] = ["Ada", "Leo", "Max", "Eva", "Ben"].map((n) => a.join(n));
  const cmd = (op: string, s = first!) => a.send(s, { t: "orbit", op });
  cmd("port");
  cmd("ship");
  a.room.orbit.tick(0.1);
  cmd("board");
  for (const s of rest) cmd("board", s);
  expect(rest.at(-1)?.last("built")?.ok).toBeFalse();
  cmd("launch");
  cmd("launch");
  a.room.orbit.tick(10);
  a.room.save();
  a.room.dispose();
  expect(db.load("flight")?.orbit?.state).toMatchObject({ time: 18, fuel: 98, coolant: 99 });
  const b = createRoom("flight", db),
    ada = b.join("Ada"),
    ben = b.join("Ben"),
    o = b.room.orbit;
  expect(o.view().crew.map((q) => q.name)).toEqual(["Ada"]);
  expect(JSON.stringify(o.view())).not.toContain("ownerKey");
  o.tick(18);
  expect(ben.last("orbital")?.view.crew[0]?.zone).toBe("station");
  b.send(ada, { t: "orbit", op: "board" });
  b.leave(ada);
  expect(o.save().crew.filter(([, p]) => p.zone === "station")).toHaveLength(4);
  const leo = b.join("Leo");
  for (const op of ["board", "launch"]) b.send(leo, { t: "orbit", op });
  o.tick(28);
  expect(o.view().crew).toHaveLength(0);
  expect(o.state.fuel).toBe(98);
  b.room.dispose();
  db.close();
});
test("EVA via airlock, rock collision and automatic rescue", () => {
  const p = pilot(),
    s = initial(),
    belt = rocks(17),
    r = belt[0]!,
    events: string[] = [];
  p.zone = "station";
  p.z = 14.9;
  move(p, { x: 0, y: 0, z: 1 }, s, belt, 0.1, (d) => events.push(d));
  expect(events).toEqual(["eva"]);
  Object.assign(p, { x: r.x + r.radius, y: r.y, z: r.z });
  move(p, { x: 0, y: 0, z: 0 }, s, belt, 0.1, () => {});
  expect(p.x).toBeCloseTo(r.x + r.radius + 3.25);
  p.oxygen = 0.01;
  move(p, { x: 0, y: 0, z: 0 }, s, belt, 0.1, () => {});
  expect(p).toMatchObject({ zone: "station", oxygen: 100, x: 0 });
});
test("After G6 the Nexus unlocks orbit and seals the seven deeds and exclusive cargo", () => {
  const { campaign, tech, build, p } = campaignRig();
  const n = build.machines.add("nexus", 3, 0, 0, 0, null);
  campaign.load({ phase: 7, completed: true });
  campaign.handle(p, { t: "phase_begin", nexusId: n.id });
  expect(tech.state.unlocked).toContain("orbit");
  expect(campaign.state.phase).toBe(8);
  for (const d of ["spaceport", "dock", "eva", "rock", "spacework", "convoy", "scope"] as const) campaign.record(d);
  campaign.check();
  expect(campaign.state.done).toHaveLength(7);
  Object.assign(campaign.state.cargo, orbitalPhase.cargo);
  expect(campaign.launch(p, n)).toContain("[I]");
  build.machines.industry.load({ step: through(8) });
  expect(campaign.launch(p, n)).toBeNull();
  expect(campaign.state.completed).toBeTrue();
});
