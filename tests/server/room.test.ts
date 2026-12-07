import { expect, test } from "bun:test";
import { depositRadius, WorldGen } from "../../src/shared/world/worldgen";
import { createRoom } from "../support/roomHarness";

test("co-op: join, see each other, server-authoritative mining", async () => {
  const { room, join, moveTo, send } = createRoom("t");
  const a = join("Ana<script>", 400);
  const b = join("Beto", 100);
  const welcomeB = b.last("welcome");
  expect(welcomeB?.players.map((p) => p.name)).toEqual(["Anascript"]); // sanitized
  expect(welcomeB?.players[0]?.hue).toBe(40);
  expect(a.all("join").some((m) => m.player.name === "Beto")).toBe(true);

  const world = new WorldGen(room.seed);
  const node = world.depositsNear(0, 0, 60)[0]!;

  // Too far away: strike is broadcast but yields nothing.
  send(a, { t: "mine", node: node.id });
  expect(a.all("hit").some((m) => !m.ok)).toBe(true);
  expect(a.last("inv")).toBeUndefined();

  // Walk up to the node and mine.
  moveTo(a, world, node.x + depositRadius(node) + 0.5, node.z);
  await Bun.sleep(600);
  send(a, { t: "mine", node: node.id });
  expect(a.inventory().ferrite_ore).toBe(1);
  // Teammate sees the node shrink.
  expect(b.all("node").some((m) => m.id === node.id && m.amount === 59)).toBe(true);

  // Spamming faster than the swing cooldown is rejected.
  send(a, { t: "mine", node: node.id });
  expect(a.inventory().ferrite_ore).toBe(1);
  room.dispose();
});

test("co-op: branch piles are picked up once, by whoever is close enough", () => {
  const { room, join, moveTo, send } = createRoom("branches");
  const a = join("A");
  const b = join("B");
  const world = new WorldGen(room.seed);
  let pile = world.vegetationChunk(0, 0).branches[0];
  for (let i = 1; !pile; i++) pile = world.vegetationChunk(i, 0).branches[0];

  moveTo(a, world, pile.x + 1, pile.z);
  moveTo(b, world, pile.x - 1, pile.z);
  send(a, { t: "pickup", id: pile.id });
  send(b, { t: "pickup", id: pile.id }); // too late
  expect(a.inventory().branches).toBe(3);
  expect(b.last("inv")).toBeUndefined();
  expect(b.all("taken").some((m) => m.id === pile.id)).toBe(true);
  room.dispose();
});

test("malformed client messages are ignored", () => {
  const { room, join } = createRoom("junk");
  const a = join("A");
  for (const raw of ["", "{", "null", "42", '{"t":"mine","node":"x"}', '{"t":"pickup"}']) room.onText(a, raw);
  expect(a.last("inv")).toBeUndefined();
  room.dispose();
});
