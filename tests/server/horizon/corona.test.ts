import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { bearing, freshSector, PARTS, POWER, sectorPoint, sectorStep } from "../../../src/shared/horizon/corona";
import { freshUmbra } from "../../../src/shared/horizon/deep";
import { testKey } from "../../support/roomHarness";
import { horizonRig } from "./rig";

const full = () => ({
  ...freshSector(),
  spine: 1,
  arc: 3,
  lens: 1,
  radiator: 3,
  converter: 1,
  transmitter: 1,
  on: true,
});

test("a sector's energy always adds up: what it captures is auxiliaries, heat and net, and a full accumulator throttles it", () => {
  const s = full();
  const a = sectorStep(s, 1, 1, 0.5, 1e6, 1000);
  expect(a.gross).toBeCloseTo(POWER.ARC * 3 * POWER.LENS);
  expect(a.aux + a.net + a.heat).toBeCloseTo(a.gross, 9);
  expect([a.aux, Math.round(a.net * 10) / 10]).toEqual([13, 85.3]);
  const b = sectorStep(s, 1, 1, 0.5, 5, 1000); // room for 5 MJ: 10 MW over this half second
  expect(b.net).toBeCloseTo(10);
  expect(b.aux + b.net + b.heat).toBeCloseTo(b.gross, 9);
  expect(b.gross).toBeLessThan(a.gross / 3); // the collectors back off: nothing is captured to be thrown away
  const weak = { ...freshSector(), spine: 1, arc: 1, converter: 1, on: true };
  const c = sectorStep(weak, 0.2, 1, 0.5, 1e6, 100);
  expect(c.net).toBeLessThan(0); // a faint disc does not cover the auxiliaries: the accumulator does
  expect(c.aux + c.net + c.heat).toBeCloseTo(c.gross, 9);
  expect(sectorStep(weak, 0.2, 1, 0.5, 1e6, 0)).toEqual({ gross: 0, aux: 0, heat: 0, net: 0 });
  expect([weak.on, weak.fault]).toEqual([false, "starved"]);
  const loose = full();
  sectorStep(loose, 1, 0.3, 0.5, 1e6, 1000);
  expect([loose.on, loose.fault]).toEqual([false, "unstable"]);
});

test("closing the cooling loop overheats a sector into a safe stop that can be diagnosed, cooled and restarted", () => {
  const a = horizonRig("termico");
  a.begin();
  const eva = a.crew("Eva");
  const h = a.deep.state;
  const s = h.grid.sectors[2]!;
  Object.assign(s, full(), { on: false });
  h.base.push({ kind: "anchor", x: 16, z: 0 }, { kind: "anchor", x: -16, z: 0 });
  a.cmd(eva, "start", { index: 2 });
  expect(eva.last("built")?.reason).toContain("150 MJ");
  h.store.fusion_cell = 1;
  a.cmd(eva, "charge", { item: "fusion_cell" });
  a.cmd(eva, "charge", { item: "fusion_cell" });
  expect([h.grid.buffer, h.store.fusion_cell, eva.last("built")?.reason]).toEqual([
    1440,
    0,
    expect.stringContaining("No hay"),
  ]);
  a.cmd(eva, "start", { index: 2 });
  expect([s.on, h.grid.buffer]).toEqual([true, 1440 - POWER.START_MJ]);
  a.run(60);
  expect(s.heat).toBeLessThan(30); // three radiators shed more than it makes
  expect(h.grid.buffer).toBeGreaterThan(3000);
  a.cmd(eva, "cool", { index: 2 });
  let seconds = 0;
  for (; s.on && seconds < 400; seconds++) a.run(1);
  expect([s.on, s.fault, s.cool]).toEqual([false, "thermal", false]);
  expect(seconds).toBeGreaterThan(20); // gradual: the crew sees it coming for half a minute or more
  expect(s.wear).toBeCloseTo(0.04);
  a.cmd(eva, "start", { index: 2 });
  expect(eva.last("built")?.reason).toContain("Demasiado caliente");
  a.cmd(eva, "cool", { index: 2 });
  a.run(30);
  expect(s.heat).toBeLessThan(POWER.RESTART);
  const before = h.grid.buffer;
  a.cmd(eva, "start", { index: 2 });
  expect([s.on, s.fault, h.grid.buffer]).toEqual([true, undefined, before - POWER.START_MJ]);
  a.cmd(eva, "stop", { index: 2 });
  a.cmd(a.crew("Max", "ground"), "stop", { index: 2 });
  expect(s.on).toBeFalse();
  a.room.dispose();
});

test("a sector is raised in order, by hand in place or by the drone bay, and what is taken off comes back whole", () => {
  const db = new RoomStore(":memory:");
  const a = horizonRig("montaje", db);
  a.begin();
  Object.assign(a.deep.state, { route: true, yard: 3, umbra: { ...freshUmbra(), at: "deep" } });
  const ada = a.crew("Ada", "deep");
  const h = a.deep.state;
  const suit = a.orbit.crew.get(testKey("Ada"))!;
  for (const p of Object.values(PARTS))
    for (const [k, n] of Object.entries(p.cost)) h.store[k as "coal"] = (h.store[k as "coal"] ?? 0) + n * 2;
  const held = { ...h.store };
  const part = (kind: string, more: object = {}) => a.cmd(ada, "part", { index: 1, kind, y: bearing(1), ...more });
  part("spine");
  expect(ada.last("built")?.reason).toContain("Acércate en EVA");
  Object.assign(suit, sectorPoint(1), { z: sectorPoint(1).z + 10 });
  part("arc");
  expect(ada.last("built")?.reason).toBe("Monta antes la espina de servicio");
  part("spine", { y: bearing(1) + 1 });
  expect(ada.last("built")?.reason).toContain("alinearla");
  part("spine");
  part("converter");
  expect(ada.last("built")?.reason).toBe("Monta antes un arco colector");
  part("arc");
  part("arc");
  part("converter");
  part("spine");
  expect([h.grid.sectors[1], ada.last("built")?.reason]).toEqual([
    expect.objectContaining({ spine: 1, arc: 2, converter: 1 }),
    "Ya está al máximo",
  ]);
  a.cmd(ada, "queue", { index: 1, kind: "radiator" });
  expect(ada.last("built")?.reason).toContain("bahía de drones");
  h.base.push({ kind: "bay", x: 16, z: 0 });
  a.cmd(ada, "queue", { index: 1, kind: "radiator" });
  a.cmd(ada, "queue", { index: 4, kind: "arc" }); // no spine there: refused, nothing paid
  expect(h.grid.jobs).toHaveLength(1);
  a.run(20);
  a.room.save();
  a.room.dispose();
  const b = horizonRig("montaje", db);
  const g = b.deep.state;
  expect(g.grid.jobs[0]).toMatchObject({ sector: 1, part: "radiator", left: POWER.JOB_S - 20 });
  b.run(POWER.JOB_S - 20);
  expect(g.grid.sectors[1]).toMatchObject({ spine: 1, arc: 2, converter: 1, radiator: 1 });
  const bob = b.join("Ada");
  const strip = (kind: string) => b.cmd(bob, "strip", { index: 1, kind });
  strip("spine");
  expect(bob.last("built")?.reason).toBe("La espina sostiene el resto del sector");
  g.grid.sectors[1]!.on = true;
  strip("radiator");
  expect(bob.last("built")?.reason).toBe("Detén el sector antes de desmontar");
  g.grid.sectors[1]!.on = false;
  for (const k of ["radiator", "converter", "arc", "arc", "spine"]) strip(k);
  expect(g.grid.sectors[1]).toMatchObject({ spine: 0, arc: 0, converter: 0, radiator: 0 });
  expect(g.store).toEqual(held); // every piece paid once and refunded once
  b.room.dispose();
  db.close();
});
