import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { ECHO } from "../../../src/shared/horizon/catalog";
import {
  DELAYS,
  lensTarget,
  matchingDelay,
  reading,
  reference,
  trace,
  WINDOW,
  windowAt,
} from "../../../src/shared/horizon/sim";
import { horizonRig } from "./rig";

test("the singularity is one deterministic signal: windows can be predicted and only one delay matches", () => {
  expect(reading(77, 123.5)).toEqual(reading(77, 123.5));
  expect(reading(77, 123.5)).not.toEqual(reading(78, 123.5));
  for (const t of [0, 40, 173, 900]) {
    const r = reading(9, t);
    for (const v of Object.values(r)) expect(v >= 0 && v <= 1).toBeTrue();
    const w = windowAt(9, t);
    expect(w.open).toBe(r.distortion < WINDOW);
    expect(reading(9, t + w.wait).distortion).toBeLessThan(WINDOW); // it opens when it says
    if (w.wait > 2) expect(reading(9, t + w.wait - 2).distortion).toBeGreaterThanOrEqual(WINDOW);
    expect(w.left).toBeGreaterThan(0);
  }
  for (const epoch of [0, 1, 7, 33]) {
    const right = matchingDelay(5, epoch);
    const gap = (k: number) =>
      Math.max(...[0, 0.7, 1.9, 3.3].map((x) => Math.abs(trace(5, epoch, k, x) - reference(5, epoch, x))));
    for (let k = 0; k < DELAYS; k++) expect(gap(k) < 1e-9).toBe(k === right);
  }
});

test("two operators share the three measurements, the route survives a restart, and the ground cannot operate", () => {
  const db = new RoomStore(":memory:");
  const a = horizonRig("eco", db);
  const ada = a.crew("Ada"),
    leo = a.crew("Leo"),
    max = a.crew("Max", "ground");
  a.cmd(ada, "probe", { index: 0 });
  expect(ada.last("built")?.reason).toBe("Inicia la fase 9 en el Nexo");
  a.begin();
  const h = a.deep.state,
    stock = a.orbit.state.stock;
  a.cmd(max, "probe", { index: 0 });
  expect(max.last("built")?.reason).toContain("estación");
  a.cmd(leo, "probe", { index: 0 });
  expect(leo.last("built")?.reason).toContain("Falta una sonda");
  Object.assign(stock, { deep_probe: 3, field_data: 0, singular_sensor: 1 });
  // Leo lays the network (one probe per bearing) while Ada holds the lens on the drifting image.
  for (const index of [0, 3, 5]) a.cmd(leo, "probe", { index });
  a.cmd(leo, "probe", { index: 3 });
  expect([stock.deep_probe, h.probes.length, leo.last("built")?.reason]).toEqual([
    0,
    3,
    expect.stringContaining("ya tiene"),
  ]);
  a.cmd(ada, "correlate", { index: 0 });
  expect(ada.last("built")?.reason).toContain("Completa antes");
  for (let t = 0; t < 140 && (h.lens < 1 || h.net < 1); t++) {
    const to = lensTarget(a.room.seed, h.clock);
    for (let k = 0; k < 12; k++) a.cmd(ada, "lens", { x: to.az - h.az, y: to.el - h.el });
    a.run(1);
  }
  expect([h.lens, h.net]).toEqual([1, 1]);
  expect(stock.field_data).toBeGreaterThan(8); // the probes reported while the network closed
  expect(h.ledger.data).toBe(stock.field_data ?? 0);
  a.cmd(ada, "auto");
  expect([h.servo, h.auto, stock.singular_sensor]).toEqual([true, true, 0]);
  stock.field_data = 40;
  const wrong = (matchingDelay(a.room.seed, Math.floor(h.clock / 60) + h.salt) + 1) % DELAYS;
  a.cmd(leo, "correlate", { index: wrong });
  expect([h.corr, stock.field_data]).toEqual([0, 40 - ECHO.MISS_DATA]);
  a.cmd(leo, "correlate", { index: (wrong + 3) % DELAYS });
  expect(leo.last("built")?.reason).toContain("espera"); // a miss blocks the console a few seconds
  a.run(5);
  stock.field_data = 30;
  for (let i = 0; i < ECHO.PICKS; i++)
    a.cmd(leo, "correlate", { index: matchingDelay(a.room.seed, Math.floor(h.clock / 60) + h.salt) });
  expect([h.corr, stock.field_data, h.route]).toEqual([3, 30 - 3 * ECHO.PICK_DATA, false]);
  a.run(0.5);
  expect([h.route, a.campaign.state.flags.includes("echo")]).toEqual([true, true]);
  a.campaign.check();
  expect(a.campaign.state.done).toEqual(["echo"]);
  expect(ada.last("singularity")?.state.route).toBeTrue();
  a.room.save();
  a.room.dispose();
  const b = horizonRig("eco", db);
  expect(b.deep.state).toMatchObject({ route: true, lens: 1, net: 1, corr: 3, servo: true });
  expect(b.deep.state.probes).toHaveLength(3);
  expect(b.join("Ada").last("welcome")?.horizon?.route).toBeTrue();
  b.room.dispose();
  db.close();
});

test("an inner probe wears out, stops reporting, and is recovered as scrap and replaced", () => {
  const a = horizonRig("sonda");
  const eva = a.crew("Eva");
  a.begin();
  const stock = a.orbit.state.stock;
  stock.deep_probe = 2;
  a.cmd(eva, "probe", { index: 0 });
  a.cmd(eva, "probe", { index: 1 });
  a.run(1500, 2);
  const [inner, outer] = a.deep.state.probes;
  expect(inner?.health).toBe(0);
  expect(outer?.health).toBeGreaterThan(0.5);
  expect(a.deep.state.ledger.probesLost).toBe(1);
  const got = stock.field_data ?? 0;
  a.run(60, 2);
  expect((stock.field_data ?? 0) - got).toBe(3); // only the outer one still talks: one unit every 20 s
  a.cmd(eva, "recover", { index: 0 });
  a.cmd(eva, "recover", { index: 1 });
  expect([stock.orbital_alloy, stock.deep_probe, a.deep.state.probes.length]).toEqual([1, 1, 0]);
  a.cmd(eva, "probe", { index: 0 });
  expect(a.deep.state.probes[0]).toMatchObject({ slot: 0, health: 1 });
  a.cmd(eva, "probe", { index: 9 });
  a.cmd(eva, "lens", { x: Number.NaN, y: 99 });
  expect(a.deep.state.el).toBeCloseTo(0.6);
  expect(a.deep.state.az).toBe(0.5);
  a.room.dispose();
});
