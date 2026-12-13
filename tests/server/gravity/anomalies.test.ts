import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { WORLD } from "../../../src/shared/data/constants";
import { ANOMALY, crystalAt, isAnomalyCrystal } from "../../../src/shared/gravity/anomalies";
import { radarReveal } from "../../../src/shared/utility/radar";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { createRoom } from "../../support/roomHarness";

test("anomalies are deterministic, on dry land, away from the spawn, and never change the terrain", () => {
  for (const seed of [5, 77, 2024]) {
    const plain = new WorldGen(seed);
    const heights = [0, 40, 320, -500].map((x) => plain.height(x, x * 0.7));
    const world = new WorldGen(seed);
    const again = new WorldGen(seed);
    const first = world.anomalies.first!;
    expect(first).toBeTruthy(); // every world has one a short trip away
    expect(Math.hypot(first.x, first.z)).toBeCloseTo(ANOMALY.FIRST, 3);
    const all = world.anomalies.near(0, 0, 3000);
    expect(all.length).toBeGreaterThan(8);
    expect(again.anomalies.near(0, 0, 3000)).toEqual(all);
    expect([0, 40, 320, -500].map((x) => world.height(x, x * 0.7))).toEqual(heights);
    const ids = new Set<number>();
    for (const s of all) {
      expect(world.height(s.x, s.z)).toBeGreaterThan(WORLD.SEA_LEVEL);
      expect(s.y).toBe(world.height(s.x, s.z));
      expect(Math.hypot(s.x, s.z)).toBeGreaterThanOrEqual(ANOMALY.MIN_RADIUS);
      expect(s.radius).toBeGreaterThanOrEqual(26);
      expect(s.rocks.length).toBeGreaterThanOrEqual(10);
      expect(s.rocks[0]!.size).toBeGreaterThan(3); // the island at its heart
      expect(s.crystals).toHaveLength(ANOMALY.CRYSTALS);
      for (const [k, id] of s.crystals.entries()) {
        ids.add(id);
        expect(isAnomalyCrystal(id)).toBeTrue();
        expect(world.anomalies.siteOf(id)).toBe(s);
        const at = crystalAt(s, k, 123.4);
        expect(Math.hypot(at.x - s.x, at.z - s.z)).toBeLessThan(s.radius * 0.5); // it orbits well inside the zone
        expect(at.y - s.y).toBeGreaterThan(1);
        expect(at.y - s.y).toBeLessThan(6); // within a jump in low gravity
      }
      // Lighter inside, normal one step outside.
      expect(world.anomalies.gravity(s.x + s.radius - 1, s.z)).toBe(ANOMALY.GRAVITY);
      expect(world.anomalies.gravity(s.x + s.radius + 1, s.z)).toBe(1);
    }
    expect(ids.size).toBe(all.length * ANOMALY.CRYSTALS);
    // Stratic Cores keep ids of their own.
    for (const c of world.cores.near(0, 0, 3000)) expect(isAnomalyCrystal(c.id)).toBeFalse();
    expect(world.anomalies.gravity(0, 0)).toBe(1);
  }
});

test("a fragment gives three gravitons once per room, only from inside the anomaly, and the ledger is saved", () => {
  const db = new RoomStore(":memory:");
  const h = createRoom("anomalia", db, { sandbox: false });
  const world = new WorldGen(h.room.seed);
  const site = world.anomalies.first!;
  const [id, other] = site.crystals as [number, number];
  const ana = h.join("Ana");
  const pick = (n: number) => h.send(ana, { t: "core_pickup", id: n });
  pick(id);
  expect(ana.last("built")).toMatchObject({ ok: false, reason: "Demasiado lejos del fragmento" });
  h.moveTo(ana, world, site.x + 3, site.z);
  pick(id);
  expect(ana.inventory().graviton).toBe(ANOMALY.YIELD);
  expect(ana.last("cores")).toMatchObject({ taken: [id] });
  pick(id);
  expect(ana.last("built")).toMatchObject({ ok: false, reason: "Ese fragmento ya no está" });
  pick(ANOMALY.BASE + 8 * 999_999 + 1); // a crystal no site owns
  expect(ana.inventory().graviton).toBe(ANOMALY.YIELD);
  // A radar in reach shows the anomaly, harvested or not.
  const seen = radarReveal(world, [{ x: site.x + 100, z: site.z }], new Set([id]));
  expect(seen.anomalies?.map((a) => a.id)).toContain(site.id);
  h.room.save();
  h.room.dispose();
  expect(db.load("anomalia")?.cores).toContain(id);
  const back = createRoom("anomalia", db, { sandbox: false });
  const eva = back.join("Eva");
  expect(eva.last("welcome")?.cores).toContain(id);
  back.moveTo(eva, world, site.x, site.z);
  back.send(eva, { t: "core_pickup", id });
  expect(eva.inventory().graviton).toBeUndefined();
  back.send(eva, { t: "core_pickup", id: other });
  expect(eva.inventory().graviton).toBe(ANOMALY.YIELD);
  back.room.dispose();
  db.close();
});
