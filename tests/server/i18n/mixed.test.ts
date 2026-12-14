import { afterEach, describe, expect, test } from "bun:test";
import { RoomManager } from "../../../src/server/RoomManager";
import { LAUNCHED, PHASE_BRIEF } from "../../../src/shared/campaign/comms";
import { getLocale, setLocale, withLocale } from "../../../src/shared/i18n/locale";
import type { ServerMsg } from "../../../src/shared/net/protocol";
import { spanishIn } from "../../shared/i18n/spanish";
import { createRoom, FakeBus, FakeSocket } from "../../support/roomHarness";

afterEach(() => setLocale("es"));

/** Every sentence a socket was sent: refusals, errors, chat lines of the room, transmissions. */
function read(s: FakeSocket, from = 0): string[] {
  return s.inbox.slice(from).flatMap((m: ServerMsg) => {
    if (m.t === "chat") return m.line.kind === "system" ? [m.line.text] : [];
    if (m.t === "comms") return [m.text];
    if (m.t === "error") return [m.message];
    return "reason" in m && typeof m.reason === "string" ? [m.reason] : [];
  });
}
const isSpanish = (text: string) => spanishIn(text) !== null;

/** Ana reads Spanish and Bo English, in the same campaign room; each asks for things the room refuses. */
function coop() {
  const h = createRoom("mixta", null, { sandbox: false });
  const ana = h.join("Ana", 10, { lang: "es" });
  const bo = h.join("Bo", 200, { lang: "en" });
  const refusals = (s: FakeSocket) => {
    h.send(s, { t: "build", item: "smelter", x: 6, z: 6, rot: 0 }); // carries none
    h.send(s, { t: "phase_launch", nexusId: 999 }); // no nexus
    h.send(s, { t: "wire", a: 901, b: 902 }); // no such machines
    h.send(s, { t: "chat", text: "/bailar" }); // no such command
  };
  return { ...h, ana, bo, refusals };
}

describe("two players in one room, one in Spanish and one in English", () => {
  test("each is briefed and answered in their own language, and the room keeps its own", () => {
    const { ana, bo, refusals } = coop();
    expect(read(ana)).toContain(PHASE_BRIEF[1]!);
    expect(read(bo)).toContain(withLocale("en", () => PHASE_BRIEF[1]!));
    const [a0, b0] = [ana.inbox.length, bo.inbox.length];
    refusals(ana);
    refusals(bo);
    const [es, en] = [read(ana, a0), read(bo, b0)];
    expect(es.length).toBeGreaterThanOrEqual(3);
    expect(en.length).toBe(es.length);
    expect(es).toContain("No tienes Fundidora");
    expect(en).toContain("You have no Smelter");
    expect(es).toContain("Comando desconocido: /bailar · escribe /help");
    expect(en).toContain("Unknown command: /bailar · type /help");
    expect(es.filter((x) => !isSpanish(x))).toEqual([]);
    expect(en.filter(isSpanish)).toEqual([]);
    expect(getLocale()).toBe("es");
  });

  test("what the room announces reaches each in theirs, once; what players type is never touched", () => {
    const { ana, bo, join, send, leave } = coop();
    const [a0, b0] = [ana.inbox.length, bo.inbox.length];
    const cy = join("Cy", 90, { lang: "en" });
    send(ana, { t: "chat", text: "hola equipo, ¿quién trae carbón?" });
    leave(cy);
    expect(read(ana, a0)).toEqual(["Cy se unió a la sala", "Cy salió de la sala"]);
    expect(read(bo, b0)).toEqual(["Cy joined the room", "Cy left the room"]);
    const typed = (s: FakeSocket) =>
      s
        .all("chat")
        .filter((m) => m.line.kind === "player")
        .map((m) => m.line.text);
    expect(typed(ana)).toEqual(["hola equipo, ¿quién trae carbón?"]);
    expect(typed(bo)).toEqual(typed(ana));
    // Whoever joins later reads the room's past lines in their language, and the typed ones as written.
    const di = join("Di", 40, { lang: "en" });
    const past = di.last("welcome")?.chat ?? [];
    expect(past.map((l) => l.text)).toContain("Cy joined the room");
    expect(past.map((l) => l.text)).toContain("hola equipo, ¿quién trae carbón?");
  });

  test("a launch is told to everyone in their language: Orbital Control and the chat line", () => {
    const h = createRoom("lanza", null, { sandbox: false });
    const ana = h.join("Ana", 10, { lang: "es" });
    const bo = h.join("Bo", 200, { lang: "en" });
    const [a0, b0] = [ana.inbox.length, bo.inbox.length];
    const room = h.room as unknown as { campaign: { say(text: () => string): void }; broadcast(m: ServerMsg): void };
    room.campaign.say(() => LAUNCHED[1]!);
    room.broadcast({ t: "phaseLaunched", phase: 1, nexusId: 1, by: "Ana" });
    room.broadcast({ t: "techUnlocked", tech: "steam", by: "Bo" });
    expect(read(ana, a0)).toEqual([
      LAUNCHED[1]!,
      "Fase 1 lanzada a la órbita por Ana",
      "Tecnología desbloqueada: Energía a Vapor (entrega de Bo)",
    ]);
    expect(read(bo, b0)).toEqual([
      "Phase 1 capsule in orbit. Reception confirmed. Well done, colony.",
      "Phase 1 launched to orbit by Ana",
      "Technology unlocked: Steam Power (delivered by Bo)",
    ]);
  });

  test("it does not depend on the language the room's own process happens to be in (a local room)", () => {
    setLocale("en");
    const { ana, bo, refusals } = coop();
    const [a0, b0] = [ana.inbox.length, bo.inbox.length];
    refusals(ana);
    refusals(bo);
    expect(read(ana, a0).filter((x) => !isSpanish(x))).toEqual([]);
    expect(read(bo, b0).filter(isSpanish)).toEqual([]);
    expect(read(ana)).toContain(withLocale("es", () => PHASE_BRIEF[1]!));
    expect(getLocale()).toBe("en");
  });
});

describe("changing language in the middle of a session", () => {
  test("from that moment the answers and the announcements come in the new one, with no reconnection", () => {
    const { ana, bo, refusals, join, send } = coop();
    send(bo, { t: "lang", lang: "es" });
    send(ana, { t: "lang", lang: "en" });
    send(ana, { t: "lang", lang: "klingon" }); // ignored
    const [a0, b0] = [ana.inbox.length, bo.inbox.length];
    refusals(ana);
    refusals(bo);
    join("Cy", 90);
    expect(read(ana, a0).filter(isSpanish)).toEqual([]);
    expect(read(bo, b0).filter((x) => !isSpanish(x))).toEqual([]);
    expect(read(ana, a0).at(-1)).toBe("Cy joined the room");
    expect(read(bo, b0).at(-1)).toBe("Cy se unió a la sala");
    expect(ana.closed ?? bo.closed).toBeNull();
  });

  test("a client from before the game spoke two languages is answered in Spanish", () => {
    const h = createRoom("vieja", null, { sandbox: false });
    const old = h.join("Ana");
    h.send(old, { t: "phase_launch", nexusId: 1 });
    expect(read(old).filter((x) => !isSpanish(x))).toEqual([]);
  });
});

describe("turned away at the door, in the language of whoever knocks", () => {
  test("wrong password, a name that is taken, and a session opened elsewhere", () => {
    const h = createRoom("puerta", null, { sandbox: false });
    h.join("Ana", 10, { private: true, pass: "secreta" });
    const bo = h.join("Bo", 10, { lang: "en", pass: "nope" });
    expect([bo.last("error")?.message, bo.closed]).toEqual(["Wrong password for this private room.", 4003]);
    const ana2 = h.join("Ana", 10, { lang: "en", pass: "secreta", token: "another-operator-token-000" });
    expect(ana2.last("error")?.message).toBe("That name already belongs to another operator in this room.");
    const cy = h.join("Cy", 10, { pass: "nope" });
    expect(cy.last("error")?.message).toBe("Contraseña incorrecta para esta sala privada.");
  });

  test("a full room, before any hello: the language comes with the connection", () => {
    const rooms = new RoomManager();
    const bus = new FakeBus();
    rooms.attach(bus);
    const knock = (lang?: string) => {
      const s = new FakeSocket(bus);
      s.data = { room: "llena", playerId: 0, ...(lang ? { lang } : {}) };
      rooms.open(s);
      return s;
    };
    for (let i = 0; i < 8; i++) knock();
    expect(knock("en").last("error")?.message).toBe("The room is full.");
    expect(knock("es").last("error")?.message).toBe("La sala está llena.");
    expect(knock().last("error")?.message).toBe("La sala está llena.");
    rooms.shutdown();
  });
});
