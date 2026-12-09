import { expect, test } from "bun:test";
import { DRONE, type DronePhase } from "../../../src/shared/drones/flight";
import type { MachineState } from "../../../src/shared/net/protocol";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { droneRig } from "../../support/droneRig";

const world = new WorldGen(5); // buildRig's world
const sum = (m: MachineState) => Object.values(m.items).reduce((a, b) => a + b, 0);

test("a full trip by belt: titanium loaded at an outpost lands at the base, exactly, and the drone flies home", () => {
  const rig = droneRig();
  const { build, port, until, sent } = rig;
  const src = build.machines.add("storage", 300, -12, 0, 0, null);
  src.items = { titanium_ingot: 50 };
  const out = port(300, 0, { hasDrone: true, channel: 3 });
  const base = port(0, 0, { droneMode: "receive", channel: 3 });
  const dst = build.machines.add("storage", 0, 12, 0, 0, null);
  build.belts.add({ from: src.id, fromPort: 1, to: out.id, toPort: 0 }, 8, 4);
  build.belts.add({ from: base.id, fromPort: 1, to: dst.id, toPort: 0 }, 8, 4);
  const first = until(() => !!rig.flight(out));
  expect(rig.flight(out)?.cargo).toEqual(["titanium_ingot", DRONE.BATCH]); // goes as soon as a stack of 20 is in
  expect(first).toBeLessThan(25);
  const f = rig.flight(out);
  let high = 0;
  for (let k = 0; k <= 50; k++) high = Math.max(high, world.height(300 - 6 * k, 0));
  expect(f?.cruise).toBeGreaterThanOrEqual(high + DRONE.CLEARANCE);
  until(() => (dst.items.titanium_ingot ?? 0) === 50 && !rig.flight(out));
  expect([dst.items, src.items, out.items, base.items]).toEqual([{ titanium_ingot: 50 }, {}, {}, {}]);
  const phases = sent.flatMap((m) => (m.t === "drones" ? m.list.map((x) => x.phase) : []));
  const trip: DronePhase[] = ["takeoff", "outbound", "landing", "return_takeoff", "returning", "return_landing"];
  expect(phases.slice(0, 6)).toEqual(trip);
  expect(phases.length).toBe(12); // two trips: 20, then the other 30
  expect(sent.filter((m) => m.t === "undrone").length).toBe(2);
  expect(out.droneStatus === "charging" || out.droneStatus === "dock").toBe(true);
});

test("each load goes to the receiver on its channel with the most room; other channels and senders are ignored", () => {
  const { port, run, flight } = droneRig();
  const fuller = port(100, 0, { droneMode: "receive", channel: 2, items: { coal: 250 } });
  const roomier = port(-100, 0, { droneMode: "receive", channel: 2, items: { coal: 100 } });
  port(0, 100, { droneMode: "receive", channel: 5 }); // empty, but another channel
  port(0, -100, { channel: 2 }); // sending, not receiving
  const out = port(0, 0, { hasDrone: true, channel: 2, items: { circuit: 25 } });
  run(0.2);
  expect(flight(out)?.target).toBe(roomier.id);
  expect(flight(out)?.cargo).toEqual(["circuit", 25]);
  expect(fuller.droneStatus).toBe("receive");
  expect(roomier.droneStatus).toBe("inbound");
});

test("a small load waits 5 s before going anyway; with no receiver the port says so", () => {
  const { port, run, flight } = droneRig();
  const out = port(0, 0, { hasDrone: true, items: { copper_ingot: 7 } });
  run(1);
  expect(out.droneStatus).toBe("no_target");
  const dst = port(80, 0, { droneMode: "receive" });
  run(4);
  expect([flight(out), out.droneStatus]).toEqual([undefined, "dock"]);
  run(1.2);
  expect(flight(out)?.cargo).toEqual(["copper_ingot", 7]);
  expect([out.items, out.droneStatus, dst.droneStatus]).toEqual([{}, "away", "inbound"]);
});

test("without power a drone never takes off, but one already flying finishes its trip", () => {
  const { gen, port, run, until, flight } = droneRig();
  gen.fuel.coal = 0;
  const out = port(0, 0, { hasDrone: true, items: { titanium_ingot: 30 } });
  const dst = port(150, 0, { droneMode: "receive" });
  run(10);
  expect([flight(out), out.droneStatus, out.items]).toEqual([undefined, "no_power", { titanium_ingot: 30 }]);
  gen.fuel.coal = 1;
  run(0.5);
  expect(flight(out)?.phase).toBe("takeoff");
  gen.fuel.coal = 0;
  gen.burn = 0; // the power dies while it climbs
  until(() => !flight(out));
  expect([dst.items, out.items]).toEqual([{ titanium_ingot: 30 }, {}]);
  run(10);
  expect([out.recharge, out.droneStatus]).toEqual([DRONE.RECHARGE, "no_power"]); // it cannot charge for the next one
});

test("the port draws 120 kW only while its drone flies or charges", () => {
  const { gen, port, run, until, flight } = droneRig();
  const out = port(0, 0, { hasDrone: true });
  port(60, 0, { droneMode: "receive" });
  run(1);
  expect([out.working, gen.load]).toEqual([false, 0]);
  out.items = { coal: 20 };
  run(0.5);
  expect([!!flight(out), out.working]).toEqual([true, true]);
  expect(gen.load).toBeCloseTo(120 / 240, 2);
  until(() => !flight(out));
  run(0.2);
  expect(out.droneStatus).toBe("charging");
  expect(out.working).toBe(true);
  run(DRONE.RECHARGE + 0.5);
  expect([out.droneStatus, out.working, out.recharge]).toEqual(["dock", false, 0]);
});

test("ports take items by belt only when sending, and give them out only when receiving", () => {
  const { build, port, run } = droneRig();
  const st = build.machines.add("storage", 20, 0, 0, 0, null);
  st.items = { coal: 10 };
  const rx = port(40, 0, { droneMode: "receive" });
  build.belts.add({ from: st.id, fromPort: 1, to: rx.id, toPort: 0 }, 8, 4);
  const tx = port(-40, 0, { items: { coal: 5 } }); // sending, no drone
  const sink = build.machines.add("storage", -60, 0, 0, 0, null);
  build.belts.add({ from: tx.id, fromPort: 1, to: sink.id, toPort: 0 }, 8, 4);
  run(20);
  expect([sum(rx), st.items.coal, sum(sink), tx.items]).toEqual([0, 10, 0, { coal: 5 }]);
});
