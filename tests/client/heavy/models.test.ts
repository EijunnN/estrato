import { expect, test } from "bun:test";
import { Box3, Vector3 } from "three";
import { aircraft, tanker } from "../../../src/client/heavy/models";
import { stationClick } from "../../../src/client/trains/ui/stationPanel";
import { orders } from "../../../src/shared/freight/fleet";

test("heavy models have distinct animated components and finite dimensions", () => {
  const plane = aircraft(false),
    dig = aircraft(true),
    truck = tanker();
  for (const model of [plane, dig, truck]) {
    const size = new Box3().setFromObject(model).getSize(new Vector3());
    expect(size.z).toBeGreaterThan(7);
    expect(Number.isFinite(size.length())).toBeTrue();
  }
  expect(plane.children.filter((n) => n.name === "fan")).toHaveLength(4);
  expect(plane.getObjectByName("auger")).toBeUndefined();
  expect(dig.getObjectByName("auger")).toBeDefined();
  expect(truck.children.filter((n) => n.name === "axle")).toHaveLength(3);
});
test("all fleet buttons route through the station message", () => {
  for (const op of orders) expect(stationClick(`train:${op}`, 17)).toEqual({ t: "train", id: 17, op });
});
