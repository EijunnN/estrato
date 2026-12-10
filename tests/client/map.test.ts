import { expect, test } from "bun:test";
import { DISCOVER_RADIUS, Discovery, type DiscoveryStore } from "../../src/client/holo/map/Discovery";
import { type MapFeeds, MapSource } from "../../src/client/holo/map/MapSource";
import { tilePx } from "../../src/client/holo/map/MapTiles";
import { mapPage } from "../../src/client/holo/map/mapPage";
import { MAX_WIDTH, MapView, MIN_WIDTH } from "../../src/client/holo/map/mapView";
import type { HoloContext, HoloPointer } from "../../src/client/holo/pages/context";
import { WorldGen } from "../../src/shared/world/worldgen";

const RECT = { x: 30, y: 96, w: 900, h: 568 };
const settle = (v: MapView) => {
  for (let i = 0; i < 400 && v.update(1 / 60); i++);
};

test("world ↔ map: the view's center sits in the middle, north up and east right, and back again", () => {
  const v = new MapView(RECT);
  v.centerOn(120, -40);
  v.width = 300;
  expect(v.toScreen(120, -40)).toEqual({ x: 480, y: 380 });
  const east = v.toScreen(150, -40);
  const north = v.toScreen(120, -70);
  expect([east.x - 480, east.y]).toEqual([90, 380]); // 30 m at 3 px/m
  expect([north.x, north.y - 380]).toEqual([480, -90]);
  const w = v.toWorld(east.x, north.y);
  expect([w.x, w.y]).toEqual([150, -70]);
  expect(v.contains(480, 380)).toBe(true);
  expect(v.contains(10, 380)).toBe(false);
});

test("dragging moves the ground with the cursor", () => {
  const v = new MapView(RECT);
  v.width = 450; // 2 px/m
  const before = v.toWorld(600, 300);
  v.pan(40, -20);
  const after = v.toScreen(before.x, before.y);
  expect([after.x, after.y]).toEqual([640, 280]);
  expect([v.cx, v.cz]).toEqual([-20, 10]);
});

test("zoom eases toward its target, keeps the point under the cursor in place and stays within 100–2400 m", () => {
  const v = new MapView(RECT);
  v.centerOn(500, 500);
  const spot = v.toWorld(800, 200);
  v.zoomAt(-3, 800, 200);
  expect(v.update(1 / 60)).toBe(true);
  expect(v.width).toBeLessThan(260);
  expect(v.width).toBeGreaterThan(260 / 1.2 ** 3);
  settle(v);
  expect(v.width).toBeCloseTo(260 / 1.2 ** 3, 5);
  const back = v.toScreen(spot.x, spot.y);
  expect(back.x).toBeCloseTo(800, 6);
  expect(back.y).toBeCloseTo(200, 6);
  v.zoomAt(-40, 480, 380);
  settle(v);
  expect(v.width).toBe(MIN_WIDTH);
  v.zoomAt(60, 480, 380);
  settle(v);
  expect(v.width).toBe(MAX_WIDTH);
  expect(MAX_WIDTH).toBe(2400); // a whole region, with its far outposts
  expect([tilePx(900), tilePx(1600), tilePx(2400)]).toEqual([64, 64, 32]); // coarser tiles far out
});

test("the view lists the 128 m tiles it overlaps", () => {
  const v = new MapView(RECT);
  v.width = 200;
  v.centerOn(64, 64); // 200 × ~126 m around the middle of tile (0, 0)
  expect(v.tiles(128)).toEqual([
    [-1, 0],
    [0, 0],
    [1, 0],
  ]);
});

test("deposits are discovered when walked near or scanned, each once, and remembered by the store", () => {
  const world = new WorldGen(5);
  const saved: number[][] = [];
  const store: DiscoveryStore = { load: () => [], save: (ids) => saved.push(ids) };
  const known = new Discovery(store);
  const d = world.depositsNear(0, 0, 400).find((n) => Math.hypot(n.x, n.z) > 2 * DISCOVER_RADIUS);
  if (!d) throw new Error("WorldGen(5) has a deposit out of reach from the spawn");
  const nearSpawn = known.near(world, 0, 0);
  expect(nearSpawn).toBeGreaterThan(0);
  expect(known.has(d.id)).toBe(false);
  expect(known.near(world, 0, 0)).toBe(0); // nothing new the second time
  expect(known.near(world, d.x + DISCOVER_RADIUS - 1, d.z)).toBeGreaterThan(0);
  expect(known.has(d.id)).toBe(true);
  const size = known.size;
  expect(known.reveal([d.id, d.id, 999_999])).toBe(1); // the scanner: duplicates count once
  expect(known.size).toBe(size + 1);
  expect(saved.length).toBe(3);
  const last = saved.at(-1) ?? [];
  expect(new Set(last).size).toBe(last.length);
  // Coming back: the saved ids are known again.
  const again = new Discovery({ load: () => last, save: () => {} });
  expect([again.has(d.id), again.size]).toEqual([true, known.size]);
});

test("on the map page a short click pings that spot, a drag pans (and stops following), the wheel zooms", () => {
  const world = new WorldGen(5);
  const none = () => [];
  const feeds = {
    players: none,
    pings: none,
    cables: none,
    belts: none,
    pipes: none,
    machines: none,
    structures: none,
    drones: none,
    rails: none,
    trains: none,
  };
  const map = new MapSource(world, feeds, null);
  map.update(0.1, 10, 20);
  const player = { name: "Ana", hue: 0, room: "r", players: 1, x: 10, z: 20, yaw: 0 };
  const c = { map, player } as HoloContext;
  const at = (fields: Partial<HoloPointer>): HoloPointer => ({
    ...{ x: 480, y: 380, dx: 0, dy: 0, down: false, pressed: false, wheel: 0, hover: "map:area", dt: 1 / 60 },
    key: () => false,
    ...fields,
  });
  const drive = (p: HoloPointer) => mapPage.pointer?.(c, p);
  drive(at({ pressed: true, down: true }));
  const click = drive(at({ x: 570, y: 380 }));
  const east = 10 + 90 / map.view.scale;
  expect(click?.action).toEqual({ t: "mark", x: east, y: world.height(east, 20), z: 20 });
  drive(at({ pressed: true, down: true }));
  const pan = drive(at({ down: true, dx: 30, dy: 0 }));
  expect([pan?.capture, map.follow, map.view.cx]).toEqual([true, false, 10 - 30 / map.view.scale]);
  expect(drive(at({}))?.action).toBeUndefined(); // the release ends the drag, no ping
  drive(at({ wheel: 2 }));
  for (let i = 0; i < 300; i++) map.view.update(1 / 60);
  expect(map.view.width).toBeCloseTo(260 * 1.2 ** 2, 5);
  drive(at({ key: (a) => a === "jump" }));
  expect([map.follow, map.view.cx, map.view.cz]).toEqual([true, 10, 20]);
});

test("VER COLONIA frames everything built (a machine 800 m out included) and the players; off until something is built", () => {
  const world = new WorldGen(5);
  const machines: Array<{ id: number; x: number; z: number }> = [];
  const structures: Array<{ x: number; z: number }> = [];
  const none = () => [];
  const feeds = {
    ...{ players: () => [{ info: { id: 2, name: "Beto", hue: 0 }, x: -40, z: 30, yaw: 0 }] },
    ...{ pings: none, cables: none, belts: none, pipes: none, drones: none, rails: none, trains: none },
    machines: () => machines,
    structures: () => structures,
  } as unknown as MapFeeds;
  const map = new MapSource(world, feeds, null);
  map.update(0.1, 0, 0);
  const player = { name: "Ana", hue: 0, room: "r", players: 1, x: 0, z: 0, yaw: 0 };
  const c = { map, player } as HoloContext;
  expect(map.hasColony()).toBe(false);
  mapPage.click("map:colony", c);
  expect([map.follow, map.view.cx]).toEqual([true, 0]); // nothing built: nothing changes
  machines.push({ id: 1, x: 12, z: 8 }, { id: 2, x: 800, z: -60 });
  structures.push({ x: 20, z: 14 });
  expect(map.hasColony()).toBe(true);
  mapPage.click("map:colony", c);
  settle(map.view);
  expect(map.follow).toBe(false);
  expect([map.view.cx, map.view.cz]).toEqual([380, -15]); // middle of x −40..800, z −60..30
  expect(map.view.width).toBeCloseTo(840 * 1.25, 6); // the box plus 25 %
  for (const [x, z] of [
    [800, -60],
    [-40, 30],
    [0, 0],
  ] as const) {
    const p = map.view.toScreen(x, z);
    expect(map.view.contains(p.x, p.y)).toBe(true);
  }
  // Too far apart for one view: as wide as the map goes, still centered on the colony.
  machines.push({ id: 3, x: 5000, z: 0 });
  mapPage.click("map:colony", c);
  settle(map.view);
  expect([map.view.width, map.view.cx]).toEqual([MAX_WIDTH, 2480]);
  mapPage.click("map:center", c);
  expect([map.follow, map.view.cx, map.view.cz]).toEqual([true, 0, 0]);
});
