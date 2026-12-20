import { expect, test } from "bun:test";
import { Box3, Mesh, Vector3 } from "three";
import { freightStats } from "../../../src/client/freight/atlas";
import { moduleCar } from "../../../src/client/freight/convoy";
import { roadPosition } from "../../../src/client/freight/FreightView";
import { container, gantry, titan } from "../../../src/client/freight/models";
import { signal } from "../../../src/client/freight/signal";
import { hiddenBush, indexSites } from "../../../src/client/world/terrain/siteMask";
import { trainRig } from "../../support/trainRig";

test("Titan fits the highway, shares its three rotating axles and has a distinct chassis", () => {
  const truck = titan();
  const axles = truck.children.filter((o) => o.name === "axle");
  expect(axles).toHaveLength(3);
  expect(new Set(axles.map((o) => (o.children[0] as Mesh).geometry)).size).toBe(1);
  const size = (o: typeof truck) => new Box3().setFromObject(o).getSize(new Vector3());
  expect(size(truck).x).toBeLessThan(4.84);
  expect(size(truck).z).toBeGreaterThan(8);
  const wagon = moduleCar(false, truck);
  expect(size(wagon).y).toBeLessThan(3.2);
  expect(size(wagon).z).toBeCloseTo(7.3);
  expect(new Box3().setFromObject(wagon).min.y).toBeGreaterThan(0.45);
  expect(size(container()).x).toBeLessThan(3);
  expect(size(gantry()).y).toBeGreaterThan(9);
  for (const model of [truck, container(), gantry()]) {
    let draws = 0;
    model.traverse((o) => {
      if (o instanceof Mesh) {
        draws++;
        expect(o.geometry.attributes.position.array.every(Number.isFinite)).toBeTrue();
        expect(o.geometry.attributes.color.count).toBe(o.geometry.attributes.position.count);
      }
    });
    expect(draws).toBeLessThanOrEqual(5);
  }
});
test("Atlas sorts bottlenecks before larger healthy station stores", () => {
  const r = trainRig();
  const large = r.station(0, 0, 0, { freight: { hub: true }, items: { coal: 1800 } });
  const full = r.station(100, 0, 0, { items: { coal: 590 } });
  const stats = freightStats(r.build.machines.all.values());
  expect(stats.map((s) => s.m.id)).toEqual([full.id, large.id]);
  expect(stats[0]?.jam).toBeTrue();
  expect(stats[1]?.ratio).toBe(0.5);
});

test("a block signal shares its housing but switches lenses independently", () => {
  const a = signal(),
    b = signal();
  const lens = (s: typeof a) => s.group.children.at(-1) as Mesh;
  const green = lens(b).position.y;
  a.set(true);
  expect(lens(a).position.y).toBeGreaterThan(green);
  expect(lens(a).material).not.toBe(lens(b).material);
  expect((a.group.children[0] as Mesh).geometry).toBe((b.group.children[0] as Mesh).geometry);
  a.set(false);
  expect(lens(a).position.y).toBe(green);
});

test("road corridors suppress bushes only while connected, without hiding solid trunks", () => {
  const r = trainRig();
  const a = r.station(0, 0),
    b = r.station(72, 0);
  a.road = { to: b.id, cargo: {}, cost: 18, delivered: 0, progress: 0, returning: false };
  indexSites([a, b], []);
  expect(hiddenBush(2, 31, 2)).toBeTrue();
  expect(hiddenBush(0, 31, 2)).toBeFalse();
  expect(hiddenBush(2, 31, 8)).toBeFalse();
  delete a.road;
  indexSites([a, b], []);
  expect(hiddenBush(2, 31, 2)).toBeFalse();
  indexSites([], []);
});

test("Titan remains on the road at either loading stop", () => {
  for (const length of [9, 57, 465]) {
    expect(roadPosition(length, 0) * length).toBeCloseTo(4.2);
    expect(roadPosition(length, 1) * length).toBeCloseTo(length - 4.2);
    expect(roadPosition(length, 0.5)).toBeCloseTo(0.5);
  }
});
