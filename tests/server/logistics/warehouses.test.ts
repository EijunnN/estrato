import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { putInto, zoneStorages } from "../../../src/server/robots/supply";
import type { Blueprint } from "../../../src/shared/blueprints/blueprint";
import { decodeBlueprint, encodeBlueprint } from "../../../src/shared/blueprints/codec";
import { MACHINES } from "../../../src/shared/data/machines";
import { contentOf } from "../../../src/shared/logic/logic";
import { defaults, lanes, type Store } from "../../../src/shared/storage/types";
import { buildRig } from "../../support/buildRig";
import { createRoom } from "../../support/roomHarness";

test("all warehouse tiers share their actual capacity with belts, bots, sensors and players", () => {
  for (const [type, cap] of [
    ["storage", 600],
    ["storage2", 2400],
    ["storage3", 9600],
    ["storage4", 38400],
  ] as const) {
    const { build, p } = buildRig({ logs: 5 });
    const m = build.machines.add(type, 0, 0, 0, 1, null);
    const tower = build.machines.add("roboport", 12, 0, 0, 0, null);
    expect(MACHINES[type].ports.length).toBe(lanes[type] * 2);
    expect(zoneStorages(build.machines.all, tower)).toContain(m);
    m.items = { logs: cap - 4 };
    expect(putInto([m], { logs: 2 }, () => {})).toEqual({});
    build.handle(p, { t: "machine", id: m.id, op: "same" });
    expect(p.inventory.logs).toBe(3);
    expect(contentOf(m, null)).toEqual([cap, cap]);
    build.handle(p, { t: "machine", id: m.id, op: "withdraw", item: "logs", count: 10 });
    expect(p.inventory.logs).toBe(13);
  }
});

function rig(type: Store) {
  const { build, p } = buildRig();
  const m = build.machines.add(type, 0, 0, 0, 0, null);
  const targets = Array.from({ length: lanes[type] }, (_, i) => {
    const dest = build.machines.add("storage", 18, i * 6, 0, 0, null);
    build.belts.add({ from: m.id, fromPort: i + lanes[type], to: dest.id, toPort: 0 }, 8, 4);
    return dest;
  });
  const run = (n: number) => {
    for (let i = 0; i < n; i++) build.tick(0.05);
  };
  return { build, p, m, targets, run };
}

test("last port wins scarce stock even if laid last, closed ports stay shut and filters match", () => {
  const { build, p, m, targets, run } = rig("storage4");
  const set = (port: number, rule: "none" | "coal" | "logs" | "overflow") =>
    build.handle(p, { t: "machine", id: m.id, op: "outlet", port, rule });
  set(6, "logs");
  set(-1, "coal");
  set(0, "overflow");
  expect(m.outlets).toBeUndefined();
  for (let i = 1; i < 5; i++) set(i, "none");
  set(5, "coal");
  build.handle(p, { t: "machine", id: m.id, op: "priority", port: 5 });
  m.items = { coal: 1, logs: 4 };
  run(180);
  expect(targets.map((t) => t.items)).toEqual([{ logs: 4 }, {}, {}, {}, {}, { coal: 1 }]);
  expect(m.items).toEqual({});
});

test("equal priority rotates and a backed up priority belt cannot block the rest", () => {
  const { build, p, m, targets, run } = rig("storage2");
  for (let i = 0; i < 4; i++) {
    m.items.logs = 1;
    run(15);
  }
  run(120);
  expect(targets.map((t) => t.items.logs)).toEqual([2, 2]);
  targets[1]!.items = { logs: 600 };
  build.handle(p, { t: "machine", id: m.id, op: "priority", port: 1 });
  m.items = { coal: 40 };
  run(400);
  expect(targets[0]!.items.coal).toBeGreaterThan(0);
  const transit = [...build.belts.all.values()].reduce((n, b) => n + b.items.length, 0);
  expect(transit + (targets[0]!.items.coal ?? 0) + (m.items.coal ?? 0)).toBe(40);
});

test("blueprint accepts six filters on Mk4 only and room reload retains cargo and priorities", () => {
  const outlets = defaults("storage4");
  outlets[5] = { item: "coal", priority: true };
  const bp: Blueprint = {
    id: "warehouse",
    name: "Vault",
    author: "Test",
    machines: [{ type: "storage4", dx: 0, dy: 0, dz: 0, rot: 0, outlets }],
    structures: [],
    belts: [],
    pipes: [],
    cables: [],
  };
  expect(decodeBlueprint(encodeBlueprint(bp))).toEqual({ ok: true, bp });
  bp.machines[0]!.type = "storage2";
  expect(decodeBlueprint(encodeBlueprint(bp)).ok).toBe(false);
  const db = new RoomStore(":memory:");
  const a = createRoom("vault", db);
  a.room.save();
  a.room.dispose();
  const saved = db.load("vault")!;
  const m = buildRig().build.machines.add("storage4", 0, 0, 0, 0, null);
  saved.machines.push({ ...m, outlets, items: { coal: 38100 } });
  db.save("vault", saved);
  const b = createRoom("vault", db);
  try {
    expect(b.join("tester").last("welcome")?.machines).toContainEqual(
      expect.objectContaining({ type: "storage4", items: { coal: 38100 }, outlets }),
    );
  } finally {
    b.room.dispose();
    db.close();
  }
});
