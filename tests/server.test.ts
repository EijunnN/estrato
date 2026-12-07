import { afterAll, beforeAll, expect, test } from "bun:test";
import { Room } from "../src/server/Room";
import type { GameSocket } from "../src/server/types";
import { encodeClientState, PlayerFlags, type ServerMsg } from "../src/shared/protocol";
import { depositRadius, WorldGen } from "../src/shared/worldgen";

/** In-memory socket + pub/sub to test room logic without a network. */
function harness() {
  const subs = new Map<string, Set<FakeWs>>();
  class FakeWs {
    data = { room: "t", playerId: 0 };
    inbox: ServerMsg[] = [];
    send(m: string) { this.inbox.push(JSON.parse(m)); }
    subscribe(t: string) { (subs.get(t) ?? subs.set(t, new Set()).get(t)!).add(this); }
    unsubscribe(t: string) { subs.get(t)?.delete(this); }
    close() {}
  }
  const pub = { publish(t: string, d: string | Uint8Array) { if (typeof d === "string") for (const s of subs.get(t) ?? []) s.inbox.push(JSON.parse(d)); } };
  return { FakeWs, pub };
}

let room: Room;
const { FakeWs, pub } = harness();
beforeAll(() => { room = new Room("t", pub); });
afterAll(() => room.dispose());

test("co-op: join, see each other, server-authoritative mining", async () => {
  const a = new FakeWs(), b = new FakeWs();
  room.add(a as unknown as GameSocket);
  room.add(b as unknown as GameSocket);
  room.onText(a as unknown as GameSocket, JSON.stringify({ t: "hello", name: "Ana<script>", hue: 400 }));
  room.onText(b as unknown as GameSocket, JSON.stringify({ t: "hello", name: "Beto", hue: 100 }));
  const welcomeB = b.inbox.find((m) => m.t === "welcome") as Extract<ServerMsg, { t: "welcome" }>;
  expect(welcomeB.players.map((p) => p.name)).toEqual(["Anascript"]); // sanitized
  expect(welcomeB.players[0]!.hue).toBe(40);
  expect(a.inbox.some((m) => m.t === "join" && m.player.name === "Beto")).toBe(true);

  const field = new WorldGen(room.seed);
  const node = field.depositsNear(0, 0, 60)[0]!;

  // Too far away: strike is broadcast but yields nothing.
  room.onText(a as unknown as GameSocket, JSON.stringify({ t: "mine", node: node.id }));
  expect(a.inbox.some((m) => m.t === "hit" && !m.ok)).toBe(true);
  expect(a.inbox.some((m) => m.t === "inv")).toBe(false);

  // Walk up to the node and mine.
  const x = node.x + depositRadius(node) + 0.5, z = node.z;
  room.onBinary(a as unknown as GameSocket, new Uint8Array(encodeClientState({ x, y: field.height(x, z), z, yaw: 0, pitch: 0, flags: PlayerFlags.Grounded })));
  await Bun.sleep(600);
  room.onText(a as unknown as GameSocket, JSON.stringify({ t: "mine", node: node.id }));
  const inv = a.inbox.findLast((m) => m.t === "inv") as Extract<ServerMsg, { t: "inv" }>;
  expect(inv.inventory.ferrite_ore).toBe(1);
  // Teammate sees the node shrink.
  expect(b.inbox.some((m) => m.t === "node" && m.id === node.id && m.amount === 59)).toBe(true);

  // Spamming faster than the swing cooldown is rejected.
  room.onText(a as unknown as GameSocket, JSON.stringify({ t: "mine", node: node.id }));
  expect((a.inbox.findLast((m) => m.t === "inv") as any).inventory.ferrite_ore).toBe(1);
});

test("co-op: branch piles are picked up once, by whoever is close enough", async () => {
  const { FakeWs: W, pub: P } = harness();
  const r = new Room("branches", P);
  const a = new W(), b = new W();
  r.add(a as unknown as GameSocket);
  r.add(b as unknown as GameSocket);
  r.onText(a as unknown as GameSocket, JSON.stringify({ t: "hello", name: "A", hue: 1 }));
  r.onText(b as unknown as GameSocket, JSON.stringify({ t: "hello", name: "B", hue: 2 }));
  const terrain = new WorldGen(r.seed);
  let pile = terrain.vegetationChunk(0, 0).branches[0];
  for (let i = 1; !pile; i++) pile = terrain.vegetationChunk(i, 0).branches[0];
  const at = (ws: InstanceType<typeof W>, x: number, z: number) =>
    r.onBinary(ws as unknown as GameSocket, new Uint8Array(encodeClientState({ x, y: terrain.height(x, z), z, yaw: 0, pitch: 0, flags: 1 })));
  at(a, pile.x + 1, pile.z);
  at(b, pile.x - 1, pile.z);
  r.onText(a as unknown as GameSocket, JSON.stringify({ t: "pickup", id: pile.id }));
  r.onText(b as unknown as GameSocket, JSON.stringify({ t: "pickup", id: pile.id })); // too late
  expect((a.inbox.findLast((m) => m.t === "inv") as any).inventory.branches).toBe(3);
  expect(b.inbox.some((m) => m.t === "inv")).toBe(false);
  expect(b.inbox.some((m) => m.t === "taken" && m.id === pile.id)).toBe(true);
  r.dispose();
});
