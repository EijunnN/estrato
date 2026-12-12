import { expect, test } from "bun:test";
import { frontierFace, frontierLook, signLines } from "../../../src/client/frontier/frontierFaces";
import { altOpen, frontier } from "../../../src/client/frontier/frontierState";
import { frontierHeader, logicClick } from "../../../src/client/frontier/logicPanel";
import { roboportClick } from "../../../src/client/frontier/roboportPanel";
import { lookOf, networkPower, screenFace } from "../../../src/client/machines/machineStatus";
import { configClipboard, copyConfig, pasteConfig } from "../../../src/client/quick/machineConfig";
import { blankMachine } from "../../../src/server/machines/consumers";
import type { MachineType } from "../../../src/shared/data/machines";
import { defaultLogic } from "../../../src/shared/logic/logic";
import type { MachineState } from "../../../src/shared/net/protocol";
import { liveCables, networks } from "../../../src/shared/rules/network";

const machine = (type: MachineType, fields: Partial<MachineState> = {}, id = 1) =>
  blankMachine({ id, type, x: 0, z: 0, rot: 0, hue: 0, node: null, ...fields });

test("an alternative recipe is open only once the colony has it, or in a sandbox room", () => {
  frontier.alts = new Set();
  expect(altOpen("circuit", false)).toBe(true);
  expect(altOpen("circuit_titanium", false)).toBe(false);
  expect(altOpen("circuit_titanium", true)).toBe(true);
  frontier.alts = new Set(["circuit_titanium"]);
  expect(altOpen("circuit_titanium", false)).toBe(true);
  frontier.alts = new Set();
});

test("a sensor's page changes one setting per click, from what it has now", () => {
  const m = machine("logic_sensor", { logic: { ...defaultLogic("logic_sensor"), ch: 2, value: 30 } });
  expect(logicClick("lg:ch:1", m)).toEqual({ t: "logic_set", id: 1, cfg: { ch: 3 } });
  expect(logicClick("lg:val:-10", m)).toEqual({ t: "logic_set", id: 1, cfg: { value: 20 } });
  expect(logicClick("lg:cmp:gt", m)).toEqual({ t: "logic_set", id: 1, cfg: { cmp: ">" } });
  expect(logicClick("lg:item:polymer", m)).toEqual({ t: "logic_set", id: 1, cfg: { item: "polymer" } });
  expect(logicClick("lg:item:all", m)).toEqual({ t: "logic_set", id: 1, cfg: { item: null } });
  expect(logicClick("lg:toggle", m)).toEqual({ t: "logic_toggle", id: 1 });
  expect(logicClick("op:take", m)).toBeUndefined();
});

test("a switch shows open in red with its lever down, a sensor green while its condition holds", () => {
  const open = machine("power_switch", { open: true });
  expect(frontierLook(open)).toMatchObject({ working: false, powered: false, fill: 1 });
  expect(frontierHeader(open)[0]).toBe("ABIERTO · SECTOR CORTADO");
  expect(lookOf(machine("power_switch")).working).toBe(true);
  const sensor = machine("logic_sensor", { signal: true, reading: 12, logic: defaultLogic("logic_sensor") });
  expect(lookOf(sensor)).toMatchObject({ working: true, powered: true });
  expect(frontierHeader(sensor)[0]).toBe("SEÑAL ACTIVA · CANAL 1");
  expect(frontierHeader(machine("logic_sensor"))[0]).toBe("SIN NADA QUE LEER");
});

test("a LED sign shows the team's text, a live metric, and turns red on its alarm", () => {
  const sign = machine("sign_panel", { text: "Nave 2" });
  expect(signLines(sign)).toEqual(["NAVE 2", ""]);
  expect(screenFace(sign, 1)).toMatchObject({ tone: "ok", big: "NAVE 2" });
  const store = machine("storage", { items: { polymer: 412 } }, 9);
  frontier.machine = (id) => (id === 9 ? store : undefined);
  const live = machine("sign_panel", {
    ...{ text: "", link: 9, reading: 412, signal: true },
    logic: { ...defaultLogic("sign_panel"), metric: true, pct: false, ch: 2 },
  });
  expect(signLines(live)).toEqual(["ALMACÉN", "412 u"]);
  expect(frontierFace(live)?.tone).toBe("off");
  frontier.machine = () => undefined;
});

test("an open switch splits the network the displays read", () => {
  const gen = machine("generator", { fuel: { coal: 5 }, powered: true, working: true }, 1);
  const sw = machine("power_switch", { open: true }, 2);
  const smelter = machine("smelter", {}, 3);
  const cables = [
    { id: 1, a: 1, b: 2, cost: 1 },
    { id: 2, a: 2, b: 3, cost: 1 },
  ];
  const closed = networkPower([gen, { ...sw, open: false }, smelter], cables);
  expect(closed.size).toBe(3);
  const byId = new Map([gen, sw, smelter].map((m) => [m.id, m]));
  expect(networks(byId.keys(), liveCables(byId, cables)).map((g) => g.length)).toEqual([1, 1, 1]);
  expect(networks(byId.keys(), cables).map((g) => g.length)).toEqual([3]);
});

test("a roboport's display counts its mini-drones and follows its first job", () => {
  frontier.jobs = [];
  const idle = machine("roboport", { input: { constructor_bot: 3 }, powered: true, working: true }, 5);
  expect(screenFace(idle, 1)).toMatchObject({ tone: "ok", status: "LISTA", big: "3/8 DRONES" });
  expect(screenFace(machine("roboport", {}, 5), 1)?.status).toBe("SIN DRONES");
  const piece = { k: "m" as const, x: 0, y: 0, z: 0, rot: 0, type: "storage" };
  frontier.jobs = [
    {
      id: 1,
      tower: 5,
      by: "Ana",
      name: "Nave",
      mode: "build",
      pieces: [piece, piece, piece, piece],
      done: [0],
      failed: [],
    },
  ];
  expect(screenFace(idle, 1)).toMatchObject({ status: "EN OBRA", side: "25 %", note: "Nave" });
  frontier.jobs = [];
});

test("personal requests are edited as whole lists, up to the limit", () => {
  frontier.requests = [["belt2", 100]];
  expect(roboportClick("rq:inc:belt2", 5)).toEqual({ t: "robot_requests", list: [["belt2", 110]] });
  expect(roboportClick("rq:del:belt2", 5)).toEqual({ t: "robot_requests", list: [] });
  expect(roboportClick("rq:add:cable", 5)).toEqual({
    t: "robot_requests",
    list: [
      ["belt2", 100],
      ["cable", 50],
    ],
  });
  expect(roboportClick("rb:add", 5)).toEqual({ t: "robot_bots", id: 5, op: "add" });
  expect(roboportClick("rb:cancel:7", 5)).toEqual({ t: "robot_cancel", id: 7 });
  expect(roboportClick("op:take", 5)).toBeUndefined();
  frontier.requests = [];
});

test("SHIFT+C / SHIFT+V carry a logic piece's settings and a sign's text", () => {
  const from = machine("sign_panel", { text: "Nave 2", logic: { ...defaultLogic("sign_panel"), ch: 4, metric: true } });
  const cfg = copyConfig(from);
  if (typeof cfg === "string") throw new Error(cfg);
  configClipboard.value = null;
  expect(pasteConfig(cfg, machine("sign_panel", {}, 8))).toEqual([
    { t: "logic_set", id: 8, cfg: { ...defaultLogic("sign_panel"), ch: 4, metric: true }, text: "Nave 2" },
  ]);
  expect(typeof pasteConfig(cfg, machine("power_switch", {}, 8))).toBe("string");
});
