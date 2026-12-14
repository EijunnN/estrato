import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { freshSector, POWER } from "../../../src/shared/horizon/corona";
import { horizonRig } from "./rig";

/** A rig with one finished sector (stopped), anchors at the base and `mj` in the accumulator. */
function crown(name: string, mj: number, db: RoomStore | null = null) {
  const a = horizonRig(name, db, []);
  a.begin();
  const h = a.deep.state;
  Object.assign(h.grid.sectors[0]!, freshSector(), {
    spine: 1,
    arc: 3,
    lens: 1,
    radiator: 3,
    converter: 1,
    transmitter: 1,
  });
  h.base.push({ kind: "anchor", x: 16, z: 0 }, { kind: "anchor", x: -16, z: 0 });
  h.grid.buffer = mj;
  const sim = a.orbit.factory.machines;
  /** A receiver at (x, 0) with `n` gravity fields at full reach (2.4 MW each, always drawing) chained to it by cable. */
  const colony = (x: number, n: number) => {
    const rx = sim.add("beam_receiver", x, 0, 0, 0, null);
    const loads = Array.from({ length: n }, (_, i) =>
      Object.assign(sim.add("gravity_field", x + 8 + i * 6, 40, 0, 0, null), { field: 2 as const, reach: 32 }),
    );
    const cables = loads.map((m, i) => sim.addCable((loads[i - 1] ?? rx).id, m.id, 3));
    return { rx, loads, cables };
  };
  return { ...a, h, sim, colony };
}

test("the crown's energy reaches a real network once: debited from the accumulator, lost in the beam, used by machines", () => {
  const a = crown("haz", 3000);
  const { h, sim } = a;
  const { rx, loads, cables } = a.colony(200, 5);
  expect(loads.every((m) => !m.working)).toBeTrue(); // 12 MW of machines and nothing to run them
  a.live(10);
  expect(loads.every((m) => m.working && m.powered)).toBeTrue();
  expect(h.grid.flow.ground).toBeCloseTo(12, 1);
  expect(h.grid.flow.loss).toBeCloseTo(12 / POWER.ETA_GROUND - 12, 1);
  a.campaign.check();
  expect(a.campaign.state.done).toContain("corona");
  // Over a minute, with every sector stopped: what left the accumulator, times the beam's efficiency, is exactly
  // what the network used plus what the receiver still holds. Nothing else moved.
  const [b0, c0, d0] = [h.grid.buffer, rx.charge ?? 0, h.ledger.deliveredMJ];
  a.live(60);
  const used = h.ledger.deliveredMJ - d0;
  expect(used).toBeCloseTo(12 * 60, 0);
  expect((b0 - h.grid.buffer) * POWER.ETA_GROUND).toBeCloseTo(used + (rx.charge ?? 0) - c0, 6);
  // Unplug the receiver: the machines stop, the accumulator stops falling, the receiver keeps what it held.
  sim.removeCable(cables[0]!.id);
  a.live(3);
  const [b1, c1, d1] = [h.grid.buffer, rx.charge ?? 0, h.ledger.deliveredMJ];
  a.live(20);
  expect(loads.some((m) => m.working)).toBeFalse();
  expect([h.grid.buffer, rx.charge, h.grid.flow.ground]).toEqual([b1, c1, 0]);
  // Dismantle it: its few megajoules go with it. Nothing comes back, nothing appears.
  sim.remove(rx.id);
  a.live(5);
  expect(h.grid.buffer).toBe(b1);
  expect(h.ledger.deliveredMJ).toBe(d1);
  a.room.dispose();
});

test("receivers take their limit and their turn: a capped one slows its machines, a starved accumulator feeds the first", () => {
  const a = crown("prioridad", 3000);
  const { h } = a;
  const one = a.colony(200, 5);
  const two = a.colony(400, 5);
  const eva = a.crew("Eva", "ground");
  a.cmd(eva, "rxset", { index: one.rx.id, x: 2, y: 1 });
  a.live(12);
  expect(h.grid.set[String(one.rx.id)]).toEqual([2, 1]);
  expect(one.rx.flow).toBeLessThanOrEqual(2000);
  expect(two.rx.flow).toBeGreaterThan(11900);
  expect(h.grid.flow.ground).toBeCloseTo(14, 0);
  // 2 MJ left and no sector running: the higher priority is topped up first, the other goes dark.
  a.cmd(eva, "rxset", { index: one.rx.id, x: 50, y: 3 });
  h.grid.buffer = 0;
  a.live(3);
  h.grid.buffer = 1;
  a.live(0.5);
  expect([(one.rx.charge ?? 0) > 0, two.rx.charge ?? 0, h.grid.buffer]).toEqual([true, 0, 0]);
  a.room.dispose();
});

test("orbital receivers lend the station only what its industry uses, and a restart keeps every megajoule where it was", () => {
  const db = new RoomStore(":memory:");
  const a = crown("orbital", 2000, db);
  const { h } = a;
  const o = a.orbit.state;
  const eva = a.crew("Eva");
  o.port = { x: 0, y: 0, z: 0, pole: 0 }; // the station's industry runs only for a colony with a port
  for (let i = 0; i < 8; i++) o.pieces.push({ kind: "smelt", x: 18 + i * 6, z: 18, rot: 0, target: 0, cycle: 0 });
  for (let i = 0; i < 4; i++) o.pieces.push({ kind: "radiator", x: 18 + i * 6, z: 24, rot: 0, target: 0, cycle: 0 });
  Object.assign(o.stock, { platinum: 500, osmium: 500, singular_sensor: 2, superconductor: 8, orbital_alloy: 8 });
  a.run(10);
  expect(o.kw).toBe(0); // 6 MW of its own: three smelters of eight
  const made = o.stock.orbital_alloy!;
  a.cmd(eva, "rx");
  expect([h.grid.rx, o.stock.singular_sensor, o.stock.superconductor]).toEqual([1, 0, 0]);
  const [b0, d0] = [h.grid.buffer, h.ledger.deliveredMJ];
  a.run(60);
  expect(h.grid.flow.orbit).toBe(10); // the other five smelters, 2 MW each
  expect(o.stock.orbital_alloy! - made).toBeGreaterThan(40); // all eight now, where three made 22
  const port = o.port;
  o.port = undefined; // industry rests, so the last megajoules it used are read before the sums are checked
  a.run(1);
  const used = h.ledger.deliveredMJ - d0;
  expect(used).toBeGreaterThan(550); // ten megawatts for a minute
  expect((b0 - h.grid.buffer) * POWER.ETA_ORBIT).toBeCloseTo(used + (o.beam ?? 0), 6);
  o.port = port;
  a.room.save();
  a.room.dispose();
  const b = horizonRig("orbital", db, []);
  expect([b.deep.state.grid.buffer, b.orbit.state.beam, b.deep.state.grid.rx]).toEqual([h.grid.buffer, o.beam, 1]);
  const [b1, held, d1] = [b.deep.state.grid.buffer, b.orbit.state.beam ?? 0, b.deep.state.ledger.deliveredMJ];
  b.run(30);
  b.orbit.state.port = undefined;
  b.run(1);
  const after = b.deep.state;
  expect((b1 - after.grid.buffer) * POWER.ETA_ORBIT).toBeCloseTo(
    after.ledger.deliveredMJ - d1 + (b.orbit.state.beam ?? 0) - held,
    6,
  );
  b.room.dispose();
  db.close();
});

test("charged idle receivers release transmitter capacity to lower-priority loads", () => {
  const a = crown("reserva", 3000);
  for (let i = 0; i < 30; i++) {
    const { rx } = a.colony(200 + i * 10, 0);
    a.h.grid.set[String(rx.id)] = [50, 3];
  }
  const active = a.colony(600, 5);
  a.live(10);
  expect(active.loads.every((m) => m.working)).toBeTrue();
  expect(a.h.grid.flow.ground).toBeCloseTo(12, 1);
  a.room.dispose();
});
