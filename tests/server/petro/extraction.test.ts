import { expect, test } from "bun:test";
import { t } from "../../../src/shared/i18n/t";
import { fieldAt, fieldsNear } from "../../../src/shared/petro/fields";
import { checkPlacement } from "../../../src/shared/rules/placement";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";
import { petroRig, run } from "../../support/petro/rig";

const world = new WorldGen(5); // the world buildRig plays in
const fields = fieldsNear(world, 0, 0, 2400);
const spot = (kind: "oil_pump" | "oil_platform", x: number, z: number) =>
  checkPlacement(world, { type: kind, x, z, from: { x, z }, machines: [], felled: () => true });

test("oil fields come from the seed alone, on land and under the sea, and leave the terrain as it was", () => {
  const again = fieldsNear(new WorldGen(5), 0, 0, 2400);
  expect(again).toEqual(fields);
  expect(fieldsNear(new WorldGen(6), 0, 0, 2400)).not.toEqual(fields);
  expect(fields.filter((f) => !f.sea).length).toBeGreaterThan(8);
  expect(fields.filter((f) => f.sea).length).toBeGreaterThan(2);
  expect(new Set(fields.map((f) => f.purity))).toEqual(new Set([0.75, 1, 1.5]));
  expect(new Set(fields.map((f) => f.id)).size).toBe(fields.length);
  // None by the spawn nor on an ore deposit; the nearest land field is a walk away, not a journey.
  for (const f of fields) expect([Math.hypot(f.x, f.z) >= 60, world.nearDeposit(f.x, f.z, 8)]).toEqual([true, false]);
  expect(Math.min(...fields.filter((f) => !f.sea).map((f) => Math.hypot(f.x, f.z)))).toBeLessThan(700);
  // Fields are read from the world, never written into it: a world that never asked for them has the same ground.
  const untouched = new WorldGen(5);
  for (const f of fields.slice(0, 12)) expect(untouched.height(f.x, f.z)).toBe(world.height(f.x, f.z));
});

test("a pumpjack stands only on a land field and a platform only over an offshore one, snapped to its center", () => {
  const land = fields.filter((f) => !f.sea).find((f) => spot("oil_pump", f.x + 3, f.z - 2).ok)!;
  const sea = fields.filter((f) => f.sea).find((f) => spot("oil_platform", f.x + 2, f.z + 2).ok)!;
  expect([!!land, !!sea]).toEqual([true, true]);
  expect(spot("oil_pump", land.x + 3, land.z - 2)).toMatchObject({ ok: true, x: land.x, z: land.z });
  expect(spot("oil_platform", sea.x + 2, sea.z + 2)).toMatchObject({ ok: true, x: sea.x, z: sea.z });
  expect(spot("oil_pump", land.x + 40, land.z)).toMatchObject({ ok: false, reason: t("petro.onOilLand") });
  expect(spot("oil_pump", sea.x, sea.z)).toMatchObject({ ok: false, reason: t("petro.onOilLand") });
  expect(spot("oil_platform", land.x, land.z)).toMatchObject({ ok: false, reason: t("petro.onOilSea") });
  expect(fieldAt(world, land.x + 3, land.z - 2)?.id).toBe(land.id);
  // Built by a player: it takes the field's richness, and the field takes no second well.
  const { build, p, sent } = buildRig({ oil_pump: 2 });
  for (const tree of world.vegetationChunk(Math.floor(land.x / 64), Math.floor(land.z / 64)).trees)
    build.trees.felled.add(tree.id);
  Object.assign(p.state, { x: land.x + 6, z: land.z });
  const msg = { t: "build", item: "oil_pump", x: land.x + 2, z: land.z + 1, rot: 0 } as const;
  build.handle(p, msg);
  const well = [...build.machines.all.values()][0]!;
  expect([well.x, well.z, well.rich, well.fluid]).toEqual([land.x, land.z, land.purity, "crude"]);
  build.handle(p, msg);
  expect(build.machines.all.size).toBe(1);
  expect(p.inventory.oil_pump).toBe(1);
  expect(sent.at(-1)).toMatchObject({ t: "built", ok: false });
});

test("wells pump their nominal flow times the field's richness, only with power, and idle once full", () => {
  for (const [type, perMinute] of [
    ["oil_pump", 120],
    ["oil_derrick", 480],
    ["oil_platform", 1200],
  ] as const)
    for (const rich of [0.75, 1, 1.5]) {
      const { build, put, pipe, power } = petroRig();
      const well = put(type);
      const tank = put("tank4");
      well.rich = rich;
      pipe(well, tank, 0, 0);
      run(build, 5);
      expect(tank.water).toBe(0); // no power, no crude
      power(well);
      run(build, 60);
      expect([type, rich, Math.round(tank.water + well.water)]).toEqual([type, rich, perMinute * rich]);
      expect(tank.fluid).toBe("crude");
    }
  const { build, put, power } = petroRig();
  const alone = put("oil_pump");
  power(alone);
  run(build, 60);
  expect([alone.water, alone.working]).toEqual([30, false]); // its buffer full, it asks for no power
});
