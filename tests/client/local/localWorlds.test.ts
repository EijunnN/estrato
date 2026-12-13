import { expect, test } from "bun:test";
import { LocalWorlds } from "../../../src/client/local/LocalWorlds";
import { memoryDb } from "../../../src/client/local/saveDb";
import { NetClient } from "../../../src/client/net/NetClient";
import { SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { SAVE_FILE } from "../../../src/server/persist/saveFile";
import { freshTech } from "../../../src/shared/data/tech";
import { type MachineState, PlayerFlags, type ServerMsg } from "../../../src/shared/net/protocol";
import { WorldGen } from "../../../src/shared/world/worldgen";

type Welcome = Extract<ServerMsg, { t: "welcome" }>;
const KIT = { generator: 1, smelter: 1, cable: 20, logs: 20, ferrite_ore: 10 };
/** A save as an old server wrote it: things by player name, nothing but the basics. */
const old = (v: number, machines: object[] = []) => ({
  v,
  deposits: [],
  branches: [],
  felled: [],
  machines,
  cables: [],
  players: { Ana: KIT },
  tech: freshTech(),
  next: { machine: machines.length + 1, cable: 1 },
});
const file = (room: string, save: object) => JSON.stringify({ format: SAVE_FILE, room, exportedAt: 1, save });

/** Join a local room as the real client does: NetClient over the host's in-memory link. */
async function play(worlds: LocalWorlds, room: string, sandbox = false) {
  const game = await worlds.open(room, sandbox);
  const net = new NetClient(game.host.dial);
  const machines = new Map<number, MachineState>();
  const built: Array<{ ok: boolean; reason?: string }> = [];
  net.on("machines", ({ list }) => {
    for (const m of list) machines.set(m.id, m);
  });
  net.on("built", (b) => built.push(b));
  let lost = 0;
  net.on("disconnected", () => lost++);
  const welcome: Welcome = await net.connect(room, "Ana", 200, sandbox);
  for (const m of welcome.machines) machines.set(m.id, m);
  const until = async (done: () => boolean, ms = 9000) => {
    for (const t0 = Date.now(); !done(); await Bun.sleep(20))
      if (Date.now() - t0 > ms) throw new Error("the local room never got there");
  };
  const leave = async () => {
    net.close();
    await game.close();
  };
  return { game, net, welcome, machines, built, until, leave, lost: () => lost };
}

const SLOW = 30_000; // the room runs in real time

test(
  "a local room: created, built in, simulated, saved, reloaded with everything, then deleted",
  async () => {
    const db = memoryDb();
    const worlds = new LocalWorlds(db);
    expect(await worlds.importJson(file("Mi-Base", old(1)))).toBe("mi-base");
    const a = await play(worlds, "mi-base");
    expect(a.welcome.inventory).toEqual(KIT); // no password asked, the things of the name they play with
    expect(a.welcome.access).toEqual({ private: false, locked: false });

    // Build a generator and a smelter on the first two free spots, wire them, fuel one and feed the other.
    const place = async (item: "generator" | "smelter") => {
      for (let x = 4; a.machines.size < (item === "generator" ? 1 : 2); x += 7) {
        const n = a.built.length;
        a.net.send({ t: "build", item, x, z: 6, rot: 0 });
        await a.until(() => a.built.length > n);
        if (x > 90) throw new Error(`nowhere to build: ${a.built.at(-1)?.reason}`);
      }
      return [...a.machines.values()].find((m) => m.type === item)!.id;
    };
    const gen = await place("generator");
    const smelter = await place("smelter");
    const spot = [...a.machines.values()].reduce((s, m) => s + m.x / 2, 0); // stand between the two to use them
    const y = new WorldGen(a.welcome.seed).height(spot, 6);
    a.net.sendState(1, { x: spot, y, z: 6, yaw: 0, pitch: 0, flags: PlayerFlags.Grounded });
    a.net.send({ t: "wire", a: gen, b: smelter });
    a.net.send({ t: "machine", id: gen, op: "fuel", item: "logs", count: 10 });
    a.net.send({ t: "machine", id: smelter, op: "recipe", recipe: "ferrite_ingot" });
    a.net.send({ t: "machine", id: smelter, op: "load", item: "ferrite_ore", count: 6 });
    // The same authoritative simulation as on the server smelts it, with nobody else around.
    await a.until(() => (a.machines.get(smelter)?.output?.ferrite_ingot ?? 0) >= 1);
    await a.game.save();
    expect(await worlds.list()).toMatchObject([{ room: "mi-base", machines: 2, sandbox: false, phase: 1 }]);
    await a.leave();
    expect(a.lost()).toBe(0); // leaving on purpose is never "connection lost"

    // A full reload: nothing in memory but what the browser's storage kept.
    const b = await play(new LocalWorlds(db), "mi-base");
    expect(b.welcome.machines.map((m) => m.type).sort()).toEqual(["generator", "smelter"]);
    expect(b.welcome.cables).toHaveLength(1);
    const kept = b.welcome.machines.find((m) => m.type === "smelter");
    expect((kept?.output?.ferrite_ingot ?? 0) + (kept?.input?.ferrite_ore ?? 0)).toBeGreaterThanOrEqual(5);
    expect(b.welcome.inventory).toMatchObject({ logs: 10, ferrite_ore: 4 });
    expect(b.welcome.inventory.generator ?? 0).toBe(0);
    expect((await worlds.load("mi-base"))?.v).toBe(SAVE_VERSION);
    await b.leave();

    await worlds.remove("mi-base");
    expect(await worlds.list()).toEqual([]);
    expect(await worlds.load("mi-base")).toBeNull();
    const fresh = await play(worlds, "mi-base", true); // the name is free again: a new world, here in free mode
    expect([fresh.welcome.machines, fresh.welcome.inventory, fresh.welcome.tech.sandbox]).toEqual([[], {}, true]);
    await fresh.leave();
    expect(await worlds.list()).toMatchObject([{ room: "mi-base", machines: 0, sandbox: true, phase: null }]);
  },
  SLOW,
);

test("export and import carry a local world to another device", async () => {
  const here = new LocalWorlds(memoryDb(), () => 5000);
  await here.importJson(
    file("colonia", old(24, [{ id: 1, type: "storage", x: 9, z: 60, rot: 0, hue: 20, node: null }])),
  );
  const a = await play(here, "colonia");
  a.net.send({ t: "pin_add", name: "Lago", x: 8, z: 1, color: 2 });
  await Bun.sleep(30);
  await a.leave();
  const text = await here.exportJson("colonia");
  expect(JSON.parse(text)).toMatchObject({ format: SAVE_FILE, room: "colonia", exportedAt: 5000, save: { v: 24 } });
  await expect(here.exportJson("otra")).rejects.toThrow("No hay ninguna sala local");

  const there = new LocalWorlds(memoryDb());
  expect(await there.importJson(text, "lo-que-sea.json")).toBe("colonia"); // the room's name is its world
  const b = await play(there, "colonia");
  expect(b.welcome.machines.map((m) => m.type)).toEqual(["storage"]);
  expect(b.welcome.pins?.map((p) => p.name)).toEqual(["Lago"]);
  expect(b.welcome.inventory).toEqual(KIT); // the local operator's things travel with the file
  await b.leave();
  // Importing over a room already here asks first.
  await expect(there.importJson(text, "", () => false)).rejects.toThrow("cancelada");
  expect(await there.importJson(text, "", () => true)).toBe("colonia");
});

test("a damaged or foreign file is refused with the reason, and nothing is kept", async () => {
  const worlds = new LocalWorlds(memoryDb());
  const good = old(24);
  const bad: Array<[string, string]> = [
    ["{", "JSON válido"],
    ["[1,2,3]", "no contiene una partida"],
    [file("x", { ...good, v: 99 }), "versión de guardado no compatible (99)"],
    [file("x", { ...good, v: "24" }), "versión"],
    [file("x", { ...good, machines: "muchas" }), "«machines»"],
    [file("x", { ...good, machines: [{ id: 1, type: "storage" }] }), "«machines»"],
    [file("x", { ...good, deposits: [[1, "lleno"]] }), "«deposits»"],
    [file("x", { ...good, players: { Ana: { logs: "x" } } }), "«players»"],
    [file("x", { ...good, next: {} }), "«next»"],
    [file("x", { ...good, tech: [] }), "«tech»"],
    [file("x", { ...good, belts: [null] }), "«belts»"],
    [file("x", good).slice(0, -20), "JSON válido"], // cut short on its way here
    [JSON.stringify(good), "a qué sala pertenece"], // a bare save needs the file's name
  ];
  for (const [text, why] of bad) await expect(worlds.importJson(text)).rejects.toThrow(why);
  expect(await worlds.list()).toEqual([]);
  expect(await worlds.importJson(JSON.stringify(good), "Respaldo-Viejo.json")).toBe("respaldo-viejo");
});

test(
  "saves of every version, v1 to v24, import and play locally",
  async () => {
    const worlds = new LocalWorlds(memoryDb());
    const box = { id: 1, type: "storage", x: 9, z: 60, rot: 0, hue: 20, node: null, items: { steel_beam: 30 } };
    for (let v = 1; v <= SAVE_VERSION; v++) {
      const room = await worlds.importJson(file(`viejo-${v}`, old(v, [box])));
      const g = await play(worlds, room);
      expect(g.welcome.machines).toMatchObject([{ type: "storage", items: { steel_beam: 30 } }]);
      expect(g.welcome.inventory).toEqual(KIT);
      await g.leave();
      expect((await worlds.load(room))?.v).toBe(SAVE_VERSION);
    }
    expect(await worlds.list()).toHaveLength(SAVE_VERSION);
  },
  SLOW,
);
