import { expect, test } from "bun:test";
import { STANDBY_TYPES } from "../../../src/shared/data/machines";
import { networkStats } from "../../../src/shared/rules/network";
import { droneRig } from "../../support/droneRig";

test("a paused extractor asks for 0 kW and drills nothing; resumed, it works again", () => {
  const { build, gen, run, say } = droneRig();
  const ex = build.machines.add("extractor", 6, 0, 0, 0, 1, "coal");
  build.machines.addCable(gen.id, ex.id, 2);
  run(2);
  expect(ex.working).toBe(true);
  say({ t: "machine", id: ex.id, op: "toggle_standby" });
  expect(ex.standby).toBe(true);
  run(1);
  const stored = ex.stored;
  const burning = gen.burn;
  run(10);
  expect([ex.working, ex.stored, gen.load, gen.burn]).toEqual([false, stored, 0, burning]);
  expect(networkStats([gen, ex]).demandKW).toBe(0);
  say({ t: "machine", id: ex.id, op: "toggle_standby" });
  expect(ex.standby).toBeUndefined(); // resumed: saved as nothing
  run(2);
  expect([ex.working, ex.stored > stored]).toEqual([true, true]);
});

test("a paused smelter keeps its ore and makes nothing until it is resumed", () => {
  const { build, gen, run, say } = droneRig();
  const sm = build.machines.add("smelter", 6, 0, 0, 0, null);
  build.machines.addCable(gen.id, sm.id, 2);
  Object.assign(sm, { recipe: "ferrite_ingot", input: { ferrite_ore: 20 } });
  say({ t: "machine", id: sm.id, op: "toggle_standby" });
  run(20);
  expect([sm.working, sm.input, sm.output]).toEqual([false, { ferrite_ore: 20 }, {}]);
  say({ t: "machine", id: sm.id, op: "toggle_standby" });
  run(20);
  expect((sm.output.ferrite_ingot ?? 0) > 0).toBe(true);
});

test("a paused drone port sends no drone (EN ESPERA); resumed, its load takes off", () => {
  const { port, run, say, flight } = droneRig();
  const out = port(120, 0, { hasDrone: true, items: { coal: 30 } });
  port(0, 0, { droneMode: "receive" });
  say({ t: "machine", id: out.id, op: "toggle_standby" });
  run(30);
  expect([flight(out), out.droneStatus]).toEqual([undefined, "standby"]);
  say({ t: "machine", id: out.id, op: "toggle_standby" });
  run(2);
  expect(flight(out)?.cargo).toEqual(["coal", 30]);
});

test("only powered production machines and the utility towers can be paused", () => {
  expect([...STANDBY_TYPES].sort() as string[]).toEqual(
    [
      ...[
        "excavator",
        "extractor2",
        "extractor3",
        "foundry",
        "mixer",
        "press",
        "crusher",
        "concrete_plant",
        "chip_fab",
        "rolling_mill",
        "wire_mill",
      ],
      ...["accelerator", "assembler", "containment", "cooling_tower", "cryostat", "deep_drill"],
      ...["drone_port", "extractor", "floodlight", "gas_collector", "manufacturer", "pump", "quantum_fab"],
      ...["radar_tower", "refinery", "roboport", "smelter"],
      // G11: wells, plants, pressure pumps and the two stations that draw power.
      ...["oil_pump", "oil_derrick", "oil_platform", "distiller", "cracker", "fuel_refinery", "polymer_plant"],
      ...["chem_plant", "electrolyzer", "treatment", "packager", "unpackager", "booster", "booster2"],
      ...["fluid_dock", "fuel_station"],
    ].sort(),
  );
  const { build, say } = droneRig();
  const store = build.machines.add("storage", 6, 0, 0, 0, null);
  say({ t: "machine", id: store.id, op: "toggle_standby" });
  expect(store.standby).toBeUndefined();
});
