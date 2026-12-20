import { expect, test } from "bun:test";
import { PerspectiveCamera, Vector3 } from "three";
import { taskHint } from "../../../src/client/campaign/signal/assignment";
import { firstRoute, lostPower } from "../../../src/client/campaign/signal/line";
import { firstDelivery, recap } from "../../../src/client/campaign/signal/progress";
import { assigned, projection } from "../../../src/client/campaign/signal/projection";
import { bearing } from "../../../src/client/campaign/signal/SkyLink";
import { freshCampaign } from "../../../src/shared/campaign/phases";
import { withLocale } from "../../../src/shared/i18n/locale";
import type { BeltState } from "../../../src/shared/net/protocol";
import { campaignRig } from "../../support/campaignRig";

test("the first confirmed load lights a dock once, including batches, never on a phase change", () => {
  const a = freshCampaign(),
    b = { ...a, cargo: { ferrite_ingot: 4 } };
  expect(firstDelivery(a, b)).toBe(true);
  expect(firstDelivery(b, b)).toBe(false);
  expect(firstDelivery(a, { ...b, phase: 2 })).toBe(false);
  expect(projection(b).match(/opacity="1"/g)).toHaveLength(1);
  expect(withLocale("en", () => recap(b))).toContain("56");
  expect(recap(b, "bloqueo")).toContain("bloqueo");
  expect(assigned([{ id: 2, name: "<img>", item: "copper_ingot" }], "copper_ingot", 1)).not.toContain("<img>");
});
test("the suit traces an empty generator only through closed switches", () => {
  const { machines: m } = campaignRig().build;
  const gen = m.add("generator", 0, 0, 0, 30, null),
    sw = m.add("power_switch", 4, 0, 0, 30, null),
    oven = m.add("smelter", 8, 0, 0, 30, null);
  oven.powered = false;
  const read = () =>
    lostPower(oven, m.all.values(), [
      { id: 1, a: gen.id, b: sw.id, cost: 1 },
      { id: 2, a: sw.id, b: oven.id, cost: 1 },
    ]);
  sw.open = false;
  expect(read()).toMatchObject({ line: "fuel", target: { machine: { id: gen.id } } });
  sw.open = true;
  expect(read()?.line).toBe("power");
  oven.powered = true;
  expect(read()).toBeUndefined();
});
test("follow a real ingot by id and distinguish a storage belt from a Nexus belt", () => {
  const { machines: m } = campaignRig().build;
  const a = m.add("smelter", 0, 0, 0, 30, null),
    b = m.add("storage", 4, 0, 0, 30, null),
    c = m.add("nexus", 8, 0, 0, 30, null);
  const belt: BeltState = { id: 3, from: a.id, to: b.id, fromPort: 1, toPort: 0, cost: 1, length: 5, items: [] };
  const read = () => firstRoute([belt], (id) => m.all.get(id));
  expect(read()).toBeUndefined();
  belt.items.push({ id: 42, item: "copper_ingot", d: 0.4 });
  expect(read()).toMatchObject({ id: 42, store: true });
  belt.to = c.id;
  expect(read()?.store).toBe(false);
  belt.from = b.id;
  expect(read()).toBeUndefined();
});

test("the station remains centered after movement, with a bounded hint behind the camera", () => {
  const camera = new PerspectiveCamera(72, 16 / 9, 0.05, 1500);
  camera.position.set(123, 1, -600);
  camera.updateMatrixWorld();
  const p = new Vector3();
  expect(bearing(camera, new Vector3(0, 0, -1), p)).toBe(true);
  expect(p.x).toBeCloseTo(0);
  expect(bearing(camera, new Vector3(-1, 1, 1), p)).toBe(false);
  expect(Math.abs(p.x)).toBeLessThanOrEqual(0.81);
  expect(Math.abs(p.y)).toBeLessThanOrEqual(0.59);
});

test("copper assignment leads to the deposit, furnace and Nexus in order", () => {
  const m = campaignRig().build.machines;
  const furnace = m.add("smelter", 1, 0, 0, 30, null);
  furnace.recipe = "copper_ingot";
  const nexus = m.add("nexus", 6, 0, 0, 30, null);
  const stations = [furnace, nexus];
  expect(taskHint("copper_ingot", {}, stations)?.target).toBe("copper");
  expect(taskHint("copper_ingot", { copper_ore: 2 }, stations)?.target).toEqual({ machine: furnace });
  expect(taskHint("copper_ingot", { copper_ingot: 2 }, stations)?.target).toEqual({ machine: nexus });
  expect(taskHint(undefined, {}, stations)).toBeUndefined();
});
