import { expect, test } from "bun:test";
import { isBlueprint } from "../../../src/shared/blueprints/codec";
import { diagnosis } from "../../../src/shared/control/status";
import { MACHINES } from "../../../src/shared/data/machines";
import type { MachineState } from "../../../src/shared/net/protocol";
import { block } from "../blueprints/module";
import { frontierRig } from "./rig";

const FULL = MACHINES.battery.capacity;

/**
 * A battery feeding an essential drill through pole 1 and, across a power switch, a second sector (pole 2 and its
 * drill); a sensor stands by the battery. No generator: the battery is all the power there is.
 */
function grid() {
  const rig = frontierRig();
  const bat = rig.add("battery", 0, 0, { charge: FULL });
  const [p1, sw, p2] = [rig.add("pole", 4, 0), rig.add("power_switch", 8, 0), rig.add("pole", 12, 0)];
  const [vital, sector] = [rig.add("extractor", 100, 100), rig.add("extractor", 140, 100)];
  const sensor = rig.add("logic_sensor", 0, 3);
  const cable = (a: MachineState, b: MachineState) => rig.build.machines.addCable(a.id, b.id, 1);
  for (const [a, b] of [[bat, p1], [p1, vital], [p1, sw], [sw, p2], [p2, sector]] as const) cable(a, b); // biome-ignore format: pairs
  const ana = rig.join("Ana", 0, 0);
  const keep = () => {
    vital.stored = 0;
    sector.stored = 0;
  };
  const set = (m: MachineState, cfg: object, text?: string) => {
    rig.goTo(ana, m);
    rig.frontier.handle(ana, { t: "logic_set", id: m.id, cfg, text } as never);
  };
  const toggle = (m: MachineState) => {
    rig.goTo(ana, m);
    rig.frontier.handle(ana, { t: "logic_toggle", id: m.id } as never);
  };
  const run = (s: number) => rig.run(s, keep);
  return { ...rig, bat, p1, sw, p2, vital, sector, sensor, ana, set, toggle, run, cable };
}

test("a sensor on the battery opens the switch under 30 %: the sector goes dark, the essentials keep running", () => {
  const g = grid();
  g.set(g.sw, { ch: 1 });
  g.run(1);
  expect([g.sensor.link, g.sensor.signal, g.sw.open]).toEqual([g.bat.id, undefined, undefined]);
  expect(g.sensor.reading).toBeGreaterThan(99);
  expect([g.vital.working, g.sector.working]).toEqual([true, true]);
  g.bat.charge = FULL * 0.2;
  g.run(0.6);
  expect([g.sensor.signal, g.sw.signal, g.sw.open, Math.round(g.sensor.reading ?? 0)]).toEqual([true, true, true, 20]);
  expect([g.vital.working, g.sector.working, g.sector.powered]).toEqual([true, false, false]);
  expect(g.build.machines.networkOf(g.sector.id).map((m) => m.id)).toEqual([g.p2.id, g.sector.id]);
  expect(diagnosis(g.sw)).toContain("Abierto");
  const left = g.bat.charge;
  g.run(2);
  expect(left - (g.bat.charge ?? 0)).toBeCloseTo((90 / 1000) * 2, 2); // only the essential drill draws now
  g.bat.charge = FULL * 0.9;
  g.run(0.6);
  expect([g.sensor.signal, g.sw.open, g.sector.working]).toEqual([undefined, undefined, true]);
});

test("a switch is thrown by hand with E unless a channel governs it; inverted, it closes only on the signal", () => {
  const g = grid();
  g.run(0.5);
  g.toggle(g.sw);
  g.run(0.3);
  expect([g.sw.open, g.sector.working, g.vital.working]).toEqual([true, false, true]);
  g.toggle(g.sw);
  g.run(0.3);
  expect([g.sw.open, g.sector.working]).toEqual([undefined, true]);
  g.set(g.sw, { ch: 1, invert: true });
  g.run(0.6);
  expect([g.sw.open, g.sector.working]).toEqual([true, false]); // no alarm: an inverted switch stays open
  g.toggle(g.sw);
  expect(g.last("built")?.reason).toContain("MANUAL");
  g.bat.charge = FULL * 0.1;
  g.run(0.6);
  expect([g.sw.open, g.sector.working]).toEqual([undefined, true]);
  g.goTo(g.ana, { x: 300, z: 300 });
  g.frontier.handle(g.ana, { t: "logic_set", id: g.sw.id, cfg: { ch: 0 } } as never);
  expect(g.sw.logic?.ch).toBe(1); // out of reach: nothing changes
});

test("sensors read storages by amount and item, and the batteries of their own network when nothing is near", () => {
  const g = grid();
  const store = g.add("storage", 40, 40, { items: { coal: 60, logs: 500 } });
  const counter = g.add("logic_sensor", 40, 43);
  g.set(counter, { ch: 2, cmp: ">", value: 50, pct: false, item: "coal" });
  const lonely = g.add("logic_sensor", 200, 200);
  g.cable(g.p1, lonely);
  g.set(lonely, { ch: 3, cmp: ">", value: 80 });
  const blind = g.add("logic_sensor", 260, 260);
  g.run(0.5);
  expect([counter.link, counter.reading, counter.signal]).toEqual([store.id, 60, true]);
  expect([lonely.link, Math.round(lonely.reading ?? 0), lonely.signal]).toEqual([undefined, 100, true]);
  expect([blind.reading, blind.signal, diagnosis(blind)]).toEqual([undefined, undefined, "Sin nada que leer"]);
  store.items.coal = 40;
  g.set(counter, { cmp: "?", ch: 99, value: -5 }); // nonsense keeps what it can
  expect(counter.logic).toMatchObject({ ch: 8, cmp: ">", value: 0, pct: false, item: "coal" });
  g.set(counter, { ch: 2, value: 50 });
  g.run(0.5);
  expect([counter.reading, counter.signal]).toEqual([40, undefined]);
});

test("a LED sign shows the team's text and a live reading, and turns to alarm with its channel", () => {
  const g = grid();
  const sign = g.add("sign_panel", 0, -4);
  g.set(sign, { ch: 1, metric: true }, "  Reserva \t$ baja, sector B cortado y demasiado largo ");
  expect(sign.text).toBe("Reserva  baja, sector B cort");
  g.run(0.5);
  expect([sign.link, Math.round(sign.reading ?? 0), sign.signal]).toEqual([g.bat.id, 100, undefined]);
  g.bat.charge = FULL * 0.25;
  g.run(0.5);
  expect([Math.round(sign.reading ?? 0), sign.signal]).toEqual([25, true]);
  g.set(g.p1, { ch: 4 }, "x"); // a pole is no logic piece
  expect([g.p1.logic, g.p1.text]).toEqual([undefined, undefined]);
});

test("blueprints carry a logic piece's settings and a sign's text, and refuse made-up ones", () => {
  const logic = { ch: 2, cmp: "<", value: 30, pct: true, item: null, invert: false, metric: true };
  const sign = { type: "sign_panel", dx: 4, dy: 0, dz: 4, rot: 0, logic, text: "Sector B" };
  const bp = { ...block, belts: [], cables: [], machines: [...block.machines, sign] };
  expect(isBlueprint(bp)).toBe(true);
  expect(isBlueprint({ ...bp, machines: [{ ...sign, logic: { ...logic, ch: 99 } }] })).toBe(false);
  expect(isBlueprint({ ...bp, machines: [{ ...sign, text: "a\nb" }] })).toBe(false);
  expect(isBlueprint({ ...bp, machines: [{ ...block.machines[3], logic }] })).toBe(false);
});
