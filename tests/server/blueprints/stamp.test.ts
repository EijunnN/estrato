import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { countPieces } from "../../../src/shared/blueprints/blueprint";
import { blueprintCost } from "../../../src/shared/blueprints/transform";
import { freshTech } from "../../../src/shared/data/tech";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";
import { createRoom, testKey } from "../../support/roomHarness";
import { block } from "./module";

const stamp = { t: "bp_stamp", id: block.id, x: -48, y: 1.5, z: 8, rot: 0 };
function start(which = "") {
  const db = new RoomStore(":memory:");
  const name = "forge-g1";
  const stock = blueprintCost(block);
  if (which === "stock") stock.belt = stock.belt! - 1;
  db.save(name, {
    v: 22,
    deposits: [],
    branches: [],
    felled: [],
    cables: [],
    players: { [testKey("Ana")]: stock },
    machines: which === "blocked" ? [{ id: 99, type: "pole", x: -40, z: 14, y: 1.5, rot: 0, hue: 20, node: null }] : [],
    tech: freshTech(which !== "tech"),
    next: { machine: 1, cable: 1 },
  });
  const r = createRoom(name, db, { sandbox: false });
  const a = r.join("Ana"),
    b = r.join("Leo");
  r.moveTo(a, new WorldGen(r.room.seed), stamp.x, stamp.z);
  r.send(a, { t: "bp_save", bp: block });
  expect(b.last("blueprints")?.list).toEqual([block]);
  r.room.dispose(); // Tick manually after reopening the saved factory.
  const snapshot = () => {
    r.room.save();
    return db.load(name)!;
  };
  return { ...r, a, b, snapshot, db };
}
for (const rot of [0, 1, 2, 3])
  test(`stamp ${rot} · real power, 90° belts, filters, storage`, () => {
    const { a, b, send, snapshot, db } = start();
    send(a, { ...stamp, rot });
    expect(a.last("bp_result")).toMatchObject({ ok: true, placed: countPieces(block) });
    expect(b.last("structures")?.list.length).toBe(6);
    expect(b.last("cables")?.list.length).toBe(3);
    expect(b.last("belts")?.list.map((l) => l.style)).toEqual(["straight", "straight"]);
    expect(Object.values(a.inventory()).every((n) => n === 0)).toBeTrue();
    const saved = snapshot();
    db.close();
    const { build } = buildRig();
    build.machines.load(saved);
    build.belts.load(saved.belts!, saved.next.belt!);
    const ms = [...build.machines.all.values()];
    expect(ms[0]!.rot).toBeCloseTo((rot * Math.PI) / 2);
    expect(ms[0]!.x).toBe([-56, -48, -40, -48][rot]!);
    expect(ms[0]!.z).toBe([8, 16, 8, 0][rot]!);
    expect(ms[2]!.filters).toEqual(block.machines[2]!.filters);
    expect(ms[1]!.recipe).toBe("ferrite_ingot");
    ms[0]!.input.ferrite_ore = 4;
    ms[4]!.fuel.coal = 3;
    for (let i = 0; i < 300; i++) build.tick(0.05);
    expect(ms[5]!.items.ferrite_ingot).toBeGreaterThan(0);
  });
for (const which of ["stock", "blocked", "tech", "port", "distance"])
  test(`atomic rejection · ${which}`, () => {
    const { a, b, snapshot, db, send } = start(which);
    if (which === "port") send(a, { t: "bp_save", bp: { ...block, belts: [...block.belts, block.belts[0]] } });
    const before = snapshot();
    send(a, { ...stamp, x: which === "distance" ? 100 : stamp.x });
    expect(a.last("bp_result")?.ok).toBeFalse();
    expect(a.last("bp_result")?.reason).toContain(
      (
        { stock: "Faltan", tech: "Investiga", port: "ya tiene cinta", blocked: "Choca", distance: "lejos" } as Record<
          string,
          string
        >
      )[which]!,
    );
    expect(snapshot()).toEqual(before);
    db.close();
    expect(b.last("structures")).toBeUndefined();
  });
test("SQLite · v1–v21 start empty, v22 shares, replaces and deletes", () => {
  const db = new RoomStore(":memory:");
  for (let v = 1; v <= 21; v++) {
    const name = `bp${v}`;
    db.save(name, {
      v,
      deposits: [],
      branches: [],
      felled: [],
      machines: [],
      cables: [],
      players: {},
      next: { machine: 1, cable: 1 },
    });
    const r = createRoom(name, db);
    const a = r.join("Ana");
    expect(a.last("welcome")?.blueprints).toEqual([]);
    r.send(a, { t: "bp_save", bp: block });
    r.room.save();
    r.room.dispose();
    expect(db.load(name)?.v).toBe(22);
    const other = createRoom(name, db),
      b = other.join("Leo");
    expect(b.last("welcome")?.blueprints).toEqual([block]);
    other.send(b, { t: "bp_save", bp: { ...block, name: "Otro" } });
    expect(b.last("blueprints")?.list).toEqual([{ ...block, author: "Leo", name: "Otro" }]);
    other.send(b, { t: "bp_delete", id: block.id });
    expect(b.last("blueprints")?.list).toEqual([]);
    other.room.dispose();
  }
  db.close();
});
