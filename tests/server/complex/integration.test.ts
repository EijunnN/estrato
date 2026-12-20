import { expect, test } from "bun:test";
import type { Blueprint } from "../../../src/shared/blueprints/blueprint";
import { decodeBlueprint, encodeBlueprint, isBlueprint } from "../../../src/shared/blueprints/codec";
import { blueprintTechs, rotateBlueprint } from "../../../src/shared/blueprints/transform";
import { freshTech, techAvailable } from "../../../src/shared/data/tech";
import { defaultLogic } from "../../../src/shared/logic/logic";
import { PETRO_TECH_IDS } from "../../../src/shared/petro/catalog/techs";
import { fluidLookup } from "../../../src/shared/refining/fluidNet";
import { checkPipe } from "../../../src/shared/rules/pipes";
import { petroRig } from "../../support/petro/rig";
import { block } from "../blueprints/module";
import { frontierRig } from "../frontier/rig";

test("petro plans preserve setpoints, lock, alarms and exact flanges through rotation", () => {
  const offset = { dy: 0, dz: 0, rot: 0 };
  const bp: Blueprint = {
    ...block,
    structures: [],
    belts: [],
    cables: [],
    machines: [
      { ...offset, type: "tank2", dx: -6, alarm: [0.15, 0.8], lock: "naphtha" },
      { ...offset, type: "flow_valve", dx: 6, limit: 240 },
    ],
    pipes: [{ from: 0, to: 1, fromPort: 0, toPort: 0, aSlot: 2, bSlot: 0, style: "curve", grade: 3 }],
  };
  expect(decodeBlueprint(encodeBlueprint(bp))).toEqual({ ok: true, bp });
  expect(rotateBlueprint(bp, 0, 20, 0, 1).machines[0]).toMatchObject({ lock: "naphtha", alarm: [0.15, 0.8] });
  for (const patch of [{ alarm: [0.9, 0.2] }, { lock: "mud" }, { limit: 240 }])
    expect(isBlueprint({ ...bp, machines: [{ ...bp.machines[0], ...patch }, bp.machines[1]] })).toBeFalse();
  expect(isBlueprint({ ...bp, pipes: [{ ...bp.pipes[0], bSlot: 2 }] })).toBeFalse();
  expect(blueprintTechs(block, { cable: 5, belt2: 6, pipe3: 2 })).toEqual(["advanced_logistics", "nuclear"]);
});
test("tank low and high alarm drive a channel even with a closer storage", () => {
  const rig = frontierRig();
  const tank = rig.add("tank2", 0, 0, { fluid: "crude", alarm: [0.1, 0.9] });
  rig.add("storage", 7, 1);
  const sensor = rig.add("logic_sensor", 7, 0, { logic: { ...defaultLogic("logic_sensor"), metric: true } });
  const sign = rig.add("sign_panel", 9, 0, { logic: { ...defaultLogic("sign_panel"), ch: 1 } });
  for (const n of [600, 6000, 11900, 3600]) {
    tank.water = n;
    rig.run(0.6);
    expect(sensor.link).toBe(tank.id);
    expect(sensor.reading).toBe(Math.round(n / 12) / 10);
    expect(!!sign.signal).toBe(n < 1200 || n > 10800);
  }
});

test("a burner restricts the whole empty line even behind a support", () => {
  const { put, pipe } = petroRig();
  const gen = put("fuel_gen"),
    support = put("pipe_support"),
    tank = put("tank2");
  tank.x = support.x + 16;
  const lines = [pipe(gen, support)];
  const check = () =>
    checkPipe({ height: () => 0 }, tank, support, lines, { pipe: 50 }, 0, fluidLookup([gen, support, tank], lines));
  tank.lock = "crude";
  expect(check().ok).toBeFalse();
  tank.lock = "naphtha";
  expect(check().ok).toBeTrue();
});
test("all ten technologies open in sequence and fuel logistics precede combined cycle", () => {
  const s = freshTech();
  s.unlocked.push("refining");
  for (const tech of PETRO_TECH_IDS) {
    expect(techAvailable(s, tech)).toBeTrue();
    s.unlocked.push(tech);
  }
  s.unlocked = s.unlocked.filter((t) => t !== "combined_cycle" && t !== "liquid_logistics");
  expect(techAvailable(s, "combined_cycle")).toBeFalse();
});
