import { expect, test } from "bun:test";
import { blankMachine } from "../../../src/server/machines/consumers";
import { moveFluid } from "../../../src/server/pipes/fluidFlow";
import { MACHINES } from "../../../src/shared/data/machines";

/** A pump with a full tank feeding an empty turbine boiler for one second, at 0, 1 or 2 cores. */
function sent(overclock: 0 | 1 | 2) {
  const pump = blankMachine({ id: 1, type: "pump", x: 0, z: 0, rot: 0, hue: 0, node: null });
  const turbine = blankMachine({ id: 2, type: "turbine", x: 9, z: 0, rot: 0, hue: 0, node: null });
  pump.overclock = overclock;
  pump.water = MACHINES.pump.capacity;
  const fill = (m: typeof pump, l: number) => {
    m.water += l;
  };
  return moveFluid([pump, turbine], "water", 1, fill).litres;
}

test("an overclocked pump also empties its tank faster: the surge follows its speed", () => {
  const base = sent(0);
  expect(base).toBeCloseTo(MACHINES.pump.rate * 2, 6);
  expect(sent(1)).toBeCloseTo(base * 1.5, 6);
  expect(sent(2)).toBeCloseTo(base * 2, 6);
});
