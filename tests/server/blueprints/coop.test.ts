import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import type { Blueprint } from "../../../src/shared/blueprints/blueprint";
import { blueprintCost, blueprintTechs } from "../../../src/shared/blueprints/transform";
import { freshTech } from "../../../src/shared/data/tech";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { createRoom, testKey } from "../../support/roomHarness";
import { block } from "./module";

test("24 slots · clients cannot forge an author, overflow the room or overwrite a valid slot with invalid data", () => {
  const r = createRoom("capacity");
  const a = r.join("Ada"),
    b = r.join("Eli");
  for (let i = 0; i < 25; i++) r.send(a, { t: "bp_save", bp: { ...block, id: String(i) } });
  expect(a.last("bp_result")?.ok).toBeFalse();
  expect(b.last("blueprints")?.list).toHaveLength(24);
  r.send(b, { t: "bp_save", bp: { ...block, id: "2", name: "Compartido" } });
  expect(a.last("blueprints")?.list[2]?.author).toBe("Eli");
  r.send(b, { t: "bp_save", bp: { ...block, id: "2", machines: [null] } });
  expect(b.last("bp_result")?.ok).toBeFalse();
  expect(r.join("Kai").last("welcome")?.blueprints?.[2]?.name).toBe("Compartido");
  r.room.dispose();
});

test("concurrent builders · one debit, stable local IDs, pipes, lift, recipe and drone config", () => {
  const base = { dy: 0, dz: 0, rot: 0 };
  const bp: Blueprint = {
    ...block,
    belts: [],
    cables: [],
    machines: [
      { ...base, type: "pipe_support", dx: -8 },
      { ...base, type: "pipe_support", dx: 0 },
      { ...base, type: "lift", dx: 8, floors: 3, reversed: true },
      { ...base, type: "assembler", dx: -8, dz: 8, recipe: "steel_beam", standby: true },
      { ...base, type: "drone_port", dx: 8, dz: 8, droneMode: "receive", channel: 8 },
    ],
    pipes: [{ from: 0, to: 1, fromPort: 0, toPort: 0, style: "straight" }],
  };
  const stock = blueprintCost(bp);
  expect(stock.pipe).toBe(6);
  expect(blueprintTechs(bp)).toContain("steam");
  const db = new RoomStore(":memory:");
  const name = "forge-g1";
  db.save(name, {
    v: 22,
    deposits: [],
    branches: [],
    felled: [],
    cables: [],
    machines: [],
    blueprints: [bp],
    players: { [testKey("Ana")]: stock, [testKey("Ben")]: stock },
    tech: freshTech(true),
    next: { machine: 81, cable: 1 },
  });
  const r = createRoom(name, db);
  const a = r.join("Ana"),
    b = r.join("Ben");
  const stamp = { t: "bp_stamp", id: bp.id, x: -48, y: 1.5, z: 8, rot: 1 };
  for (const client of [a, b]) {
    r.moveTo(client, new WorldGen(r.room.seed), stamp.x, stamp.z);
    r.send(client, stamp);
  }
  expect(a.last("bp_result")).toMatchObject({ ok: true });
  expect(b.last("bp_result")).toMatchObject({ ok: false });
  expect(b.all("pipes")).toHaveLength(1);
  expect(b.last("pipes")?.list[0]).toMatchObject({ a: 81, b: 82, style: "straight", cost: 4 });
  const ms = b.last("machines")!.list;
  expect(ms[2]).toMatchObject({ floors: 3, reversed: true });
  expect(ms[3]).toMatchObject({ recipe: "steel_beam", standby: true });
  expect(ms[4]).toMatchObject({ droneMode: "receive", channel: 8, hasDrone: false });
  r.room.save();
  expect(db.load(name)?.players[testKey("Ben")]).toEqual(stock);
  expect(db.load(name)?.machines.length).toBe(5);
  r.room.dispose();
  db.close();
});
