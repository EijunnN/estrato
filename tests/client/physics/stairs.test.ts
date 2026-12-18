import { expect, test } from "bun:test";
import { Group } from "three";
import { StructureLock } from "../../../src/client/build/structureAim";
import type { Input } from "../../../src/client/core/Input";
import { PlayerController } from "../../../src/client/player/PlayerController";
import { pieceColliders } from "../../../src/client/structures/pieceColliders";
import { Colliders } from "../../../src/client/world/physics/Colliders";
import type { Ground } from "../../../src/client/world/streaming/Ground";
import { toWorld } from "../../../src/shared/data/structures";
import { WorldGen } from "../../../src/shared/world/worldgen";

test("descending a complete stair flight keeps feet on the steps through both seams", () => {
  for (const rot of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
    for (const speed of ["walk", "sprint", "crouch"]) {
      const near = new Colliders();
      const origin = { x: 0, z: 0, rot };
      for (const [type, offset, y] of [
        ["foundation", 8, 4],
        ["stairs", 0, 0],
        ["roof", -8, 0],
      ] as const) {
        const [x, z] = toWorld(origin, 0, offset);
        for (const part of pieceColliders({ id: offset + 9, type, x, y, z, rot }, false)) near.add(part);
      }
      const ground = { height: () => -5 } as unknown as Ground;
      const player = new PlayerController(ground, near, { onJump() {}, onLand() {}, onStep() {} });
      const [x, z] = toWorld(origin, 0, 5);
      player.spawn(x, z, rot, 4);
      const input = {
        down: (k: string) => k === "forward" || k === speed,
        pressedFixed: () => false,
      } as unknown as Input;
      let along = 5;
      for (let i = 0; i < 500 && along > -5; i++) {
        player.fixed(1 / 60, input);
        along = player.pos.x * Math.sin(rot) + player.pos.z * Math.cos(rot);
        if (!player.grounded || Math.abs(player.pos.y - Math.max(0, Math.min(4, 2 + along / 2))) > 0.011)
          throw Error(`lost contact at ${along}`);
      }
      expect(along).toBeLessThanOrEqual(-5);
    }
  }
});

test("AvPag selects the upper attachment and RePag returns to ascending", () => {
  const lock = new StructureLock(new Group());
  const world = new WorldGen(5);
  const deck = { id: 1, type: "foundation" as const, x: 0, y: 10, z: 0, rot: 0 };
  const preview = (key: string) =>
    lock.resolve(world, { pressed: (k: string) => key === k, down: () => false } as unknown as Input, 0, false, deck, {
      type: "stairs",
      x: 0,
      y: 10,
      z: 4,
      rot: 0,
      from: deck,
      structures: [deck],
      machines: [],
      felled: () => true,
    }).p;
  expect(preview("lower")).toMatchObject({ ok: true, y: 6, z: 8, rot: Math.PI });
  expect(preview("")).toMatchObject({ ok: true, y: 6 });
  expect(preview("raise")).toMatchObject({ ok: true, y: 10, z: 8, rot: 0 });
  lock.dispose();
});
