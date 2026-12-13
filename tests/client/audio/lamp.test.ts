import { expect, test } from "bun:test";
import { PerspectiveCamera } from "three";
import { Flashlight } from "../../../src/client/player/Flashlight";

test("L warms and fades without changing the WebGL spotlight count", () => {
  const camera = new PerspectiveCamera();
  const clicks: boolean[] = [];
  const lamp = new Flashlight(camera, (on) => clicks.push(on));
  for (let cycle = 0; cycle < 4; cycle++) {
    for (let i = 0; i < 60; i++) {
      lamp.update(1 / 60);
      expect(lamp.light.visible).toBe(true);
      expect(lamp.light.parent).toBe(camera);
    }
    expect(lamp.light.intensity).toBeCloseTo(cycle % 2 ? 90 : 0);
    lamp.toggle();
  }
  expect(clicks).toEqual([true, false, true, false]);
});
