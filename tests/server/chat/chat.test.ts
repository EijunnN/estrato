import { expect, test } from "bun:test";
import { ChatSystem } from "../../../src/server/chat/ChatSystem";
import type { ServerPlayer } from "../../../src/server/state/players";
import { CHAT, cleanChat } from "../../../src/shared/chat/chat";
import type { ServerMsg } from "../../../src/shared/net/protocol";
import { roomSeed } from "../../../src/shared/util/math";
import { BIOME_NAMES, WorldGen } from "../../../src/shared/world/worldgen";
import { createRoom } from "../../support/roomHarness";

const lines = (s: { all(t: "chat"): Array<Extract<ServerMsg, { t: "chat" }>> }) => s.all("chat").map((m) => m.line);

test("a message reaches everyone in the room with the sender's name and suit color", () => {
  const { join, send, room } = createRoom("charla");
  const ana = join("Ana", 30);
  const bea = join("Bea", 200);
  send(ana, { t: "chat", text: "¡Hola, equipo!" });
  for (const s of [ana, bea])
    expect(lines(s).at(-1)).toMatchObject({ kind: "player", from: "Ana", hue: 30, text: "¡Hola, equipo!" });
  room.dispose();
});

test("what players type is cleaned: no line breaks or control characters, trimmed, at most 200 characters", () => {
  expect(cleanChat("  hola\r\n\tmundo\x07  ")).toBe("hola mundo");
  expect(cleanChat("<b>no html</b>")).toBe("<b>no html</b>"); // kept as text: the client shows it with textContent
  expect([...cleanChat("ñ".repeat(250))].length).toBe(CHAT.MAX_LEN);
  expect([cleanChat("   "), cleanChat(42), cleanChat(null)]).toEqual(["", "", ""]);
  const { join, send, room } = createRoom("limpio");
  const ana = join("Ana");
  const before = lines(ana).length;
  send(ana, { t: "chat", text: "\n\n  " });
  send(ana, { t: "chat", text: 7 });
  expect(lines(ana).length).toBe(before); // nothing to say: nothing sent
  send(ana, { t: "chat", text: `${"x".repeat(300)}\nfin` });
  expect(lines(ana).at(-1)?.text.length).toBe(200);
  room.dispose();
});

/** A chat system on its own, with a clock the test moves. */
function solo() {
  const out: Array<{ to: string; msg: ServerMsg }> = [];
  let now = 0;
  const chat = new ChatSystem({
    broadcast: (msg) => out.push({ to: "all", msg }),
    send: (p, msg) => out.push({ to: p.info.name, msg }),
    biome: () => "Pradera",
    now: () => now,
  });
  const player = (id: number, name: string) =>
    ({
      info: { id, name, hue: 120 },
      state: { x: 12.4, y: 3, z: -40.6, yaw: 0, pitch: 0, flags: 0 },
    }) as unknown as ServerPlayer;
  const texts = (to = "all") => out.flatMap((o) => (o.to === to && o.msg.t === "chat" ? [o.msg.line.text] : []));
  return { chat, out, player, texts, tick: (ms: number) => (now += ms) };
}

test("each player may send 5 messages every 5 seconds; the rest are refused with a note to them only", () => {
  const { chat, player, texts, tick } = solo();
  const ana = player(1, "Ana");
  for (let i = 0; i < 7; i++) chat.handle(ana, { t: "chat", text: `m${i}` });
  expect(texts()).toEqual(["m0", "m1", "m2", "m3", "m4"]);
  expect(texts("Ana")).toEqual([expect.stringContaining("Demasiados"), expect.stringContaining("Demasiados")]);
  chat.handle(player(2, "Bea"), { t: "chat", text: "yo sí" }); // each player has their own allowance
  tick(5001);
  chat.handle(ana, { t: "chat", text: "otra vez" });
  expect(texts().slice(-2)).toEqual(["yo sí", "otra vez"]);
});

test("the last 40 lines go to whoever joins, with the room's own lines (joins and leaves)", () => {
  const { join, send, leave, room } = createRoom("historia");
  const ana = join("Ana");
  const ida = join("Ida");
  leave(ida);
  send(ana, { t: "chat", text: "primero" });
  const bea = join("Bea");
  const history = bea.last("welcome")?.chat.map((l) => [l.kind, l.text]);
  expect(history).toEqual([
    ["system", "Ana se unió a la sala"],
    ["system", "Ida se unió a la sala"],
    ["system", "Ida salió de la sala"],
    ["player", "primero"],
  ]);
  room.dispose();
  const { chat, player, tick } = solo();
  const p = player(1, "Ana");
  for (let i = 0; i < 60; i++) {
    tick(1001);
    chat.handle(p, { t: "chat", text: `n${i}` });
  }
  const kept = chat.history();
  expect(kept.length).toBe(40);
  expect([kept[0]?.text, kept.at(-1)?.text]).toEqual(["n20", "n59"]);
});

test("technologies unlocked and phases launched are announced in the chat", () => {
  const { chat, texts } = solo();
  chat.observe({ t: "techUnlocked", tech: "architecture", by: "Ana" });
  chat.observe({ t: "phaseLaunched", phase: 2, nexusId: 9, by: "Bea" });
  expect(texts()).toEqual([
    expect.stringMatching(/^Tecnología desbloqueada: .+ \(entrega de Ana\)$/),
    "Fase 2 lanzada a la órbita por Bea",
  ]);
  expect(chat.history().every((l) => l.kind === "system" && l.tone === "event")).toBe(true);
});

test("/pos shares the player's X, Z and biome with the team; /help and unknown commands answer only them", () => {
  const world = new WorldGen(roomSeed("pos"));
  const { join, send, moveTo, room } = createRoom("pos");
  const ana = join("Ana", 50);
  const bea = join("Bea");
  moveTo(ana, world, 152.6, -87.2);
  send(ana, { t: "chat", text: "/pos" });
  const biome = BIOME_NAMES[world.biome.at(152.6, -87.2)];
  for (const s of [ana, bea])
    expect(lines(s).at(-1)).toMatchObject({ from: "Ana", text: `[POS] X 153 · Z -87 · ${biome}` });
  const seen = lines(bea).length;
  send(ana, { t: "chat", text: "/help" });
  send(ana, { t: "chat", text: "/baile" });
  expect(lines(bea).length).toBe(seen);
  expect(
    lines(ana)
      .slice(-2)
      .map((l) => [l.tone, l.text]),
  ).toEqual([
    ["note", expect.stringContaining("/pos")],
    ["note", "Comando desconocido: /baile · escribe /help"],
  ]);
  room.dispose();
});
