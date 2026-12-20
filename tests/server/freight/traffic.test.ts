import { expect, test } from "bun:test";
import { Group } from "three";
import { Parking } from "../../../src/client/trains/track/parking";
import { crossesTrack } from "../../../src/server/freight/road";
import { obstructsRoad, pieceBlocks, roadHit, roadProfile } from "../../../src/shared/freight/corridor";
import { measure, railEnd, railPath } from "../../../src/shared/trains/railCurve";
import type { TrackLookup } from "../../../src/shared/trains/trackPath";
import { trainRig } from "../../support/trainRig";

test("a terminal supports the whole train and uses existing curved track when connected", () => {
  const r = trainRig();
  const a = r.station(0, 0),
    b = r.station(0, 46);
  const { rails, trains } = r.build.railway;
  const t = trains.deploy(a);
  t.cars = 2;
  t.twin = true;
  t.tank = { fluid: null, litres: 0 };
  const root = new Group(),
    parking = new Parking(root);
  const world = { height: () => 0 };
  const look: TrackLookup = {
    machine: (id) => r.build.machines.all.get(id),
    rail: (id) => rails.all.get(id),
    world,
    path: (s) =>
      railPath(railEnd(look.machine(s.a)!, s.aPort, world), railEnd(look.machine(s.b)!, s.bPort, world), world),
  };
  const build = () => parking.build(t, look, rails.all.values())!;
  expect(build().length).toBeGreaterThanOrEqual(45);
  expect(parking.offset).toBeGreaterThanOrEqual(30);
  expect(root.children).toHaveLength(3);
  const rear = r.join(a, r.pillar(9, -41));
  const curve = build();
  expect(curve.points[0]?.x).toBeCloseTo(9);
  expect(root.children).toHaveLength(0);
  expect(trains.onRail(rear.id)).toBeTrue();
  const main = r.join(b, a);
  t.at = null;
  t.leg = {
    length: 46,
    t: 1,
    lead: false,
    route: { from: b.id, to: a.id, out: 1, in: 0, steps: [{ rail: main.id, rev: false }] },
  };
  expect(build().points.at(-1)?.x).toBeCloseTo(9);
  expect(parking.offset).toBe(0);
  parking.clear();
});
test("two live trains wait at a diamond, priority wins and both loads arrive", () => {
  const r = trainRig();
  const a = r.station(0, -24, 0, { items: { coal: 30 } }),
    b = r.station(0, 24, 0, { trainMode: "unload" });
  const c = r.station(-24, 0, Math.PI / 2, { items: { coal: 30 }, trainLine: 2, freight: { priority: true } }),
    d = r.station(24, 0, Math.PI / 2, { trainMode: "unload", trainLine: 2 });
  r.join(a, b);
  r.join(c, d);
  const sim = r.build.railway.trains;
  const first = sim.deploy(a),
    second = sim.deploy(c);
  r.run(4);
  expect(second.leg).toBeTruthy();
  expect(first.at).toBe(a.id);
  for (let i = 0; i < 800; i++) {
    r.run(0.05);
    expect(!!first.leg && !!second.leg).toBeFalse();
  }
  expect([b.items.coal, d.items.coal]).toEqual([30, 30]);
});
test("the same road profile protects traffic from buildings, walls and low rail crossings", () => {
  const r = trainRig();
  const a = r.station(0, 0),
    b = r.station(72, 0);
  const world = { height: () => 0 };
  a.road = { to: b.id, cargo: {}, cost: 18, delivered: 0, progress: 0, returning: false };
  const profile = roadProfile(a, b, world);
  const p = { x: 36, z: 0 };
  expect(obstructsRoad([a, b], world, (s) => roadHit(s, p, 0, 2, 1))).toBeTrue();
  expect(roadHit(profile, p, 6, 9, 1)).toBeFalse();
  expect(pieceBlocks(profile, { ...p, type: "wall", id: 9, y: 0, rot: 0 })).toBeTrue();
  for (const y of [1, 9]) {
    const path = measure([-6, 0, 6].map((z) => ({ ...p, z, y })));
    expect(crossesTrack(profile, path)).toBe(y === 1);
  }
});
