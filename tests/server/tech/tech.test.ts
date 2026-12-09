import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { TechSystem } from "../../../src/server/tech/TechSystem";
import { techAvailable } from "../../../src/shared/data/tech";
import type { Inventory, ServerMsg } from "../../../src/shared/net/protocol";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { standing } from "../../support/buildRig";
import { createRoom } from "../../support/roomHarness";

/** A saved room with a nexus (#1) at (10, 0) and what each player carries; opened as a normal (not sandbox) room. */
function normalRoom(name: string, players: Record<string, Inventory>) {
  const store = new RoomStore(":memory:");
  const nexus = { id: 1, type: "nexus" as const, x: 10, z: 0, rot: 0, hue: 30, node: null };
  const save = { v: 5, deposits: [], branches: [], felled: [], machines: [nexus], cables: [] };
  store.save(name, { ...save, next: { machine: 2, cable: 1 }, players });
  const r = createRoom(name, store, { sandbox: false });
  const world = new WorldGen(r.room.seed);
  return { ...r, world, store };
}

/** A TechSystem with recording deps. */
function lab(sandbox = false) {
  const sent: ServerMsg[] = [];
  const tech = new TechSystem(
    { send: (_, m) => sent.push(m), broadcast: (m) => sent.push(m), syncInventory: () => {} },
    sandbox,
  );
  return { tech, sent };
}

test("in a normal room belts and assemblers are locked until researched; the nexus and the basics are not", () => {
  const { room, join, send, store } = normalRoom("bloqueo", {
    Ana: { ferrite_ingot: 40, ferrite_ore: 40, branches: 20 },
  });
  const ana = join("Ana");
  expect(ana.last("welcome")!.tech).toEqual({ sandbox: false, active: null, unlocked: [], progress: {} });
  send(ana, { t: "craft", recipe: "belt", count: 1 });
  expect(ana.last("built")).toEqual({ t: "built", ok: false, reason: "Requiere investigar: Logística básica" });
  send(ana, { t: "craft", recipe: "assembler", count: 1 });
  expect(ana.last("built")?.reason).toBe("Requiere investigar: Ensamblaje y Electrónica");
  expect(ana.all("queue")).toEqual([]);
  send(ana, { t: "craft", recipe: "nexus", count: 1 });
  send(ana, { t: "craft", recipe: "cable", count: 1 });
  expect(ana.last("queue")?.queue.jobs).toEqual(["nexus", "cable"]);
  room.dispose();
  store.close();
});

test("materials handed in at a nexus unlock the research for the whole room, and only what it still needs is taken", () => {
  const { room, join, send, moveTo, world, store } = normalRoom("entrega", { Ana: { ferrite_ingot: 45, coal: 5 } });
  const ana = join("Ana");
  const beto = join("Beto");
  moveTo(ana, world, 10, 5);
  send(ana, { t: "machine", id: 1, op: "contribute" });
  expect(ana.last("built")?.reason).toBe("Elige antes una investigación en el árbol (K)");
  send(beto, { t: "research", tech: "assembly" }); // needs logistics first
  expect(beto.last("built")?.reason).toBe("Esa tecnología no está disponible");
  send(beto, { t: "research", tech: "logistics" });
  expect(ana.last("tech")?.tech.active).toBe("logistics");
  send(ana, { t: "machine", id: 1, op: "contribute", item: "coal" });
  expect(ana.last("built")?.reason).toBe("La investigación no necesita Carbón o no llevas");
  expect(ana.all("inv")).toEqual([]);
  send(ana, { t: "machine", id: 1, op: "contribute" });
  expect(ana.inventory()).toEqual({ ferrite_ingot: 15, coal: 5 });
  for (const s of [ana, beto]) {
    expect(s.last("techUnlocked")).toEqual({ t: "techUnlocked", tech: "logistics", by: "Ana" });
    expect(s.last("tech")?.tech).toMatchObject({ active: null, unlocked: ["logistics"], progress: {} });
  }
  send(ana, { t: "craft", recipe: "belt", count: 2 });
  expect(ana.last("queue")?.queue.jobs).toEqual(["belt", "belt"]);
  room.dispose();
  store.close();
});

test("switching the active research keeps what each technology already got; only available ones can be picked", () => {
  const { tech } = lab();
  expect(tech.select("steam")).toBe(false);
  expect(tech.select("logistics")).toBe(true);
  for (let i = 0; i < 30; i++) expect(tech.deliver("ferrite_ingot")).toBe(true);
  expect(tech.state.unlocked).toEqual(["logistics"]);
  expect(tech.select("distribution")).toBe(true);
  const ana = standing(1, { ferrite_ingot: 10, belt: 20 });
  expect(tech.contribute(ana, "ferrite_ingot")).toBe(10);
  expect(tech.select("assembly")).toBe(true);
  expect(tech.needs("belt")).toBe(0);
  expect(tech.deliver("belt")).toBe(false);
  expect(tech.select("distribution")).toBe(true);
  expect(tech.state.progress.distribution).toEqual({ ferrite_ingot: 10 });
  expect(tech.needs("ferrite_ingot")).toBe(30);
  expect(tech.contribute(ana, null)).toBe(16);
  expect(ana.inventory).toEqual({ ferrite_ingot: 0, belt: 4 });
  expect(tech.state.progress.distribution).toEqual({ ferrite_ingot: 10, belt: 16 });
  expect(techAvailable(tech.state, "steam")).toBe(false);
});

test("a sandbox room knows every recipe; research saved with the room comes back, sandbox flag included", () => {
  const store = new RoomStore(":memory:");
  const first = createRoom("libre", store, { sandbox: true });
  const ana = first.join("Ana");
  expect(ana.last("welcome")!.tech.sandbox).toBe(true);
  first.send(ana, { t: "craft", recipe: "turbine", count: 1 });
  expect(ana.last("built")).toBeUndefined();
  first.room.save();
  first.room.dispose();
  // Opened again without asking for a sandbox: a saved room keeps its own flag.
  const again = createRoom("libre", store, { sandbox: false });
  expect(again.join("Beto").last("welcome")!.tech.sandbox).toBe(true);
  again.room.dispose();

  const research = { sandbox: false, active: "steam" as const, unlocked: ["logistics", "assembly"] as const };
  const progress = { steam: { circuit: 4 }, distribution: { belt: 3 } };
  const base = { deposits: [], branches: [], felled: [], machines: [], cables: [], next: { machine: 1, cable: 1 } };
  store.save("ciencia", {
    v: SAVE_VERSION,
    ...base,
    players: {},
    tech: { ...research, unlocked: [...research.unlocked], progress },
  });
  const back = createRoom("ciencia", store);
  expect(back.join("A").last("welcome")!.tech).toEqual({ ...research, unlocked: ["logistics", "assembly"], progress });
  back.room.save();
  back.room.dispose();
  expect(store.load("ciencia")?.v).toBe(SAVE_VERSION);
  expect(store.load("ciencia")?.tech?.progress).toEqual(progress);
  store.close();
});
