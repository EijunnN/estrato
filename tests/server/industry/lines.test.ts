import { expect, test } from "bun:test";
import { lines } from "../../../src/shared/industry/lines";
import { droneRig } from "../../support/droneRig";
import { trainRig } from "../../support/trainRig";

test("rail progress matches actual freight received, not train capacity", () => {
  const r = trainRig({ train: 1 });
  const ledger = r.build.machines.industry;
  ledger.load({ step: 1, active: true });
  const a = r.station(0, 0, 0, { items: { circuit: 81 } });
  const mid = r.pillar(0, 65);
  const b = r.station(0, 130, 0, { trainMode: "unload" });
  r.join(a, mid);
  r.join(mid, b);
  r.say({ t: "train", id: a.id, op: "deploy" });
  r.until(() => b.items.circuit === 81);
  expect(ledger.report().rail).toBe(81);
});
test("a drone receives credit only when unloaded at the destination", () => {
  const r = droneRig();
  const ledger = r.build.machines.industry;
  ledger.load({ step: 1, active: true });
  const a = r.port(100, 0, { hasDrone: true, items: { circuit: 20 } });
  const b = r.port(0, 0, { droneMode: "receive" });
  r.until(() => !!r.flight(a));
  expect(ledger.save().drone).toBe(0);
  r.until(() => !r.flight(a));
  expect(b.items.circuit).toBe(20);
  expect(ledger.save().drone).toBe(20);
});
test("the dashboard separates stalled lines from capacity and real production", () => {
  const r = droneRig();
  const sim = r.build.machines;
  const a = sim.add("assembler", 0, 12, 0, 0, null);
  a.recipe = "circuit_titanium";
  const line = lines(sim.all.values(), 0).get("circuit");
  expect(line?.capacity).toBe(30);
  expect(line?.working).toBe(0);
  expect(line?.stops.size).toBe(1);
  a.input = { titanium_ingot: 1, copper_ingot: 2 };
  sim.addCable(r.gen.id, a.id, 1);
  r.run(5);
  expect(sim.industry.report().recent.made.circuit).toBe(2);
});
