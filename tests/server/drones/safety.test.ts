import { expect, test } from "bun:test";
import { MACHINES } from "../../../src/shared/data/machines";
import { DRONE } from "../../../src/shared/drones/flight";
import type { ServerMsg } from "../../../src/shared/net/protocol";
import { droneRig } from "../../support/droneRig";

const why = (sent: ServerMsg[]) => sent.flatMap((m) => (m.t === "built" && !m.ok ? [m.reason] : []));

test("a receiver that filled up during the flight takes what fits; the rest flies home, nothing is lost", () => {
  const { port, run, until, flight } = droneRig();
  const out = port(0, 0, { hasDrone: true, items: { titanium_ingot: 30 } });
  const dst = port(120, 0, { droneMode: "receive" });
  run(0.2);
  expect(flight(out)?.cargo).toEqual(["titanium_ingot", 30]);
  dst.items = { coal: MACHINES.drone_port.capacity - 12 }; // a belt filled it meanwhile
  until(() => flight(out)?.phase === "return_takeoff");
  expect([dst.items.titanium_ingot, flight(out)?.cargo]).toEqual([12, ["titanium_ingot", 18]]);
  until(() => !flight(out));
  expect(out.items).toEqual({ titanium_ingot: 18 });
  expect((dst.items.titanium_ingot ?? 0) + (out.items.titanium_ingot ?? 0)).toBe(30);
});

test("a receiver dismantled mid-flight: the drone turns back at once and brings all its cargo home", () => {
  const { build, port, run, until, flight, say, p } = droneRig({});
  const out = port(0, 0, { hasDrone: true, items: { circuit: 40 } });
  const dst = port(200, 0, { droneMode: "receive" });
  until(() => flight(out)?.phase === "outbound");
  run(3);
  say({ t: "machine", id: dst.id, op: "dismantle" });
  expect(build.machines.all.has(dst.id)).toBe(false);
  expect(p.inventory.drone_port).toBe(1);
  run(0.1);
  expect([flight(out)?.phase, flight(out)?.cargo]).toEqual(["returning", ["circuit", 40]]);
  const back = until(() => !flight(out));
  expect(back).toBeLessThan(10); // it was only ~3 s out
  expect([out.items, out.droneStatus]).toEqual([{ circuit: 40 }, "charging"]);
});

test("a receiver switched to another channel or to sending while the drone climbs or lands: back home, intact", () => {
  for (const change of [
    { op: "channel", channel: 4 },
    { op: "mode", mode: "send" },
  ] as const) {
    const { port, run, until, flight, say } = droneRig();
    const out = port(0, 0, { hasDrone: true, items: { coal: 22 } });
    const dst = port(60, 0, { droneMode: "receive" });
    run(1);
    say({ t: "drone", id: dst.id, ...change });
    run(0.1);
    expect(flight(out)?.phase).toBe("return_landing"); // still over its own pad: it just comes back down
    until(() => !flight(out));
    expect([out.items, dst.items]).toEqual([{ coal: 22 }, {}]);
    // And while landing at the receiver: up again and home.
    dst.droneMode = "receive";
    dst.channel = 1;
    run(DRONE.RECHARGE + 6);
    until(() => flight(out)?.phase === "landing");
    run(1);
    say({ t: "drone", id: dst.id, ...change });
    run(0.1);
    expect(flight(out)?.phase).toBe("return_takeoff");
    until(() => !flight(out));
    expect([out.items, dst.items]).toEqual([{ coal: 22 }, {}]);
  }
});

test("dismantling a port is all or nothing: refused while its drone flies or if port, drone and cargo do not fit", () => {
  const { build, port, run, until, flight, say, sent, p } = droneRig();
  const out = port(0, 0, { hasDrone: true, items: { titanium_ingot: 30 } });
  port(150, 0, { droneMode: "receive" });
  run(0.2);
  say({ t: "machine", id: out.id, op: "dismantle" });
  expect(why(sent).at(-1)).toBe("Su dron está en vuelo: espera a que vuelva al puerto");
  expect(build.machines.all.has(out.id)).toBe(true);
  until(() => !flight(out));
  out.items = { titanium_ingot: 30 };
  out.droneMode = "receive"; // so it does not fly again
  p.inventory.titanium_ingot = 1e6; // no room for the cargo
  say({ t: "machine", id: out.id, op: "dismantle" });
  expect(why(sent).at(-1)).toBe("Inventario lleno: no cabe lo que devuelve");
  expect([build.machines.all.has(out.id), p.inventory.drone, p.inventory.drone_port]).toEqual([
    true,
    undefined,
    undefined,
  ]);
  p.inventory.titanium_ingot = 0;
  say({ t: "machine", id: out.id, op: "dismantle" });
  expect(build.machines.all.has(out.id)).toBe(false);
  expect([p.inventory.drone_port, p.inventory.drone, p.inventory.titanium_ingot]).toEqual([1, 1, 30]);
});

test("installing and removing a drone: one from the inventory, back only from the pad and only if it fits", () => {
  const { port, run, flight, say, sent, p } = droneRig({ drone: 2 });
  const out = port(0, 0);
  port(90, 0, { droneMode: "receive" });
  say({ t: "drone", id: out.id, op: "install" });
  say({ t: "drone", id: out.id, op: "install" });
  expect([out.hasDrone, out.recharge, p.inventory.drone, why(sent)]).toEqual([
    true,
    DRONE.RECHARGE,
    1,
    ["Este puerto ya tiene su dron"],
  ]);
  out.items = { coal: 20 };
  run(DRONE.RECHARGE + 0.5);
  expect(!!flight(out)).toBe(true);
  say({ t: "drone", id: out.id, op: "remove" });
  expect([out.hasDrone, why(sent).at(-1)]).toEqual([true, "Su dron está en vuelo: espera a que vuelva al puerto"]);
  run(60); // back on the pad
  p.inventory.drone = 1e6;
  say({ t: "drone", id: out.id, op: "remove" });
  expect([out.hasDrone, why(sent).at(-1)]).toEqual([true, "Inventario lleno: no cabe el dron"]);
  p.inventory.drone = 0;
  say({ t: "drone", id: out.id, op: "remove" });
  expect([out.hasDrone, p.inventory.drone, out.droneStatus]).toEqual([false, 1, "dock"]);
  run(0.1);
  expect(out.droneStatus).toBe("none");
  say({ t: "drone", id: out.id, op: "channel", channel: 9 });
  say({ t: "drone", id: out.id, op: "channel", channel: 8 });
  expect(out.channel).toBe(8);
});
