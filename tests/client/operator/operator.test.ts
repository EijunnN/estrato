import { expect, test } from "bun:test";
import { Tasks } from "../../../src/client/control/Tasks";
import { Codex } from "../../../src/client/holo/codex/navigation";
import { FIRST_SELECTION } from "../../../src/client/holo/pages";
import type { HoloContext } from "../../../src/client/holo/pages/context";
import { catalog, frontier, sections } from "../../../src/client/operator/catalog";
import { induction, Operations } from "../../../src/client/operator/coach/Operations";
import { Planner } from "../../../src/client/operator/Planner";
import type { Session } from "../../../src/client/session/Session";
import { blankMachine } from "../../../src/server/machines/consumers";
import { freshCampaign } from "../../../src/shared/campaign/phases";
import type { MachineType } from "../../../src/shared/data/machines";
import { freshTech } from "../../../src/shared/data/tech";
import type { BeltState, PipeState } from "../../../src/shared/net/protocol";
import { analyze, signal } from "../../../src/shared/operator/diagnostics";

const make = (id: number, type: MachineType) => ({
  ...blankMachine({ id, type, x: 1, z: 2, rot: 0, hue: 0, node: null }),
  powered: true,
});
const context = () =>
  ({
    sel: { ...FIRST_SELECTION },
    tech: freshTech(),
    inventory: {},
    campaign: freshCampaign(),
    map: { tasks: new Tasks() },
  }) as unknown as HoloContext;

test("progressive catalog retains search, free play and full view", () => {
  const tech = freshTech();
  const stages = sections(FIRST_SELECTION, tech);
  expect(stages.some((s) => s.cat.id === "petro")).toBe(false);
  expect(frontier(tech, "physics")).toBe(false);
  expect(frontier(tech, "assembly")).toBe(true);
  expect(catalog({ ...FIRST_SELECTION, search: "turbina" }, tech).some((r) => r.output === "turbine")).toBe(true);
  const all = sections({ ...FIRST_SELECTION, allPlans: true }, tech);
  expect(all).toEqual(sections(FIRST_SELECTION, freshTech(true)));
  expect(all.length).toBeGreaterThan(stages.length);
  tech.unlocked.push("logistics", "assembly");
  expect(
    sections(FIRST_SELECTION, tech)
      .flatMap((s) => s.rows)
      .some((r) => r.output === "pump"),
  ).toBe(true);
});
test("operations to plan to codex and back keeps a batch separate from a rate", () => {
  const c = context(),
    book = new Codex();
  book.operations();
  book.click("batch:circuit:40", c);
  const planner = book.current!.planner!;
  expect(planner.graph.steps[0].need).toBe(4);
  planner.set(20);
  expect(planner.graph.steps[0].need).toBe(2);
  book.click("codex:circuit", c);
  book.click("back", c);
  expect(book.current?.planner).toBe(planner);
  book.click("back", c);
  expect(book.current?.desk).toBeDefined();
  book.click("plan:circuit:40", c);
  expect(book.current?.planner?.graph.steps[0].need).toBe(40);
});
test("typed target pins missing kits only once, without consuming stock", () => {
  const c = context();
  c.inventory.assembler = 3;
  const p = new Planner("motor");
  p.click("goal", c);
  for (const key of ["1", "2", "0", "Enter"]) p.key({ key } as KeyboardEvent);
  expect(p.rate).toBe(120);
  p.click("pin-chain", c);
  p.click("pin-chain", c);
  expect(c.map.tasks.counts.get("r:assembler")).toBe(45);
  expect(c.inventory.assembler).toBe(3);
});
test("diagnostics trace stopped upstream supply and tolerate belt cycles", () => {
  const a = make(1, "extractor"),
    b = make(2, "smelter"),
    d = make(3, "support");
  a.powered = false;
  b.recipe = "ferrite_ingot";
  const links = [
    { from: 3, to: 2 },
    { from: 2, to: 3 },
    { from: 1, to: 3 },
  ] as BeltState[];
  expect(signal(b)).toBe("input");
  expect(analyze([a, b, d], [], links).find((i) => i.m === b)?.via).toBe(a);
  a.powered = true;
  a.working = true;
  expect(analyze([a, b, d], [], links).find((i) => i.m === b)?.via).toBeUndefined();
  expect(signal(a)).toBe("run");
  a.standby = true;
  expect(signal(a)).toBe("off");
  expect(signal(make(4, "assembler"))).toBe("setup");
});
test("available pump outlets are summed before recommending an upgrade", () => {
  const pump = make(1, "pump2");
  pump.working = true;
  const pipe = { a: 1, b: 2, grade: 1, flow: 1 } as PipeState;
  expect(analyze([pump], [pipe], [])[0]).toMatchObject({ state: "pipe", limit: 300 });
  expect(analyze([pump], [{ ...pipe, grade: 4 }], [])).toHaveLength(0);
});
test("crew learning is personal and veteran alerts skip ordinary advice", () => {
  const m = make(1, "smelter");
  const s = {
    tech: freshTech(),
    player: { pos: { x: 1, z: 2 } },
    machines: { footprints: () => [m] },
  } as unknown as Session;
  const flags = new Set<string>();
  expect(induction(s, flags)?.line).toBe("scan");
  flags.add("scan");
  expect(induction(s, flags)?.target).toEqual({ machine: m });
  flags.add("visit");
  expect(induction(s, flags)?.action).toContain("P");
  flags.add("ops");
  expect(induction(s, flags)).toBeUndefined();
  const ops = new Operations();
  expect(ops.alert({ line: "idle", action: "wait" }, 0, true)).toBeUndefined();
  expect(ops.alert({ line: "idle", action: "wait" }, 5, true)).toBeUndefined();
  expect(ops.alert({ line: "danger", action: "!" }, 6, true)?.line).toBe("danger");
});

test("operator display follows ingredient buttons across pages and locates a real fault", () => {
  const c = context(),
    book = new Codex(),
    m = make(32, "smelter");
  m.powered = false;
  const buttons = new Set<string>();
  const ui = new Proxy(
    {},
    { get: (_, key) => (key === "button" || key === "region" ? (id: string) => buttons.add(id) : () => {}) },
  );
  const map = {
    ...c.map,
    feeds: { pipes: () => [], belts: () => [] },
    layers: { machines: false },
    view: { frame: () => {} },
  };
  Object.assign(c, { ui, map, time: 1, player: { x: 0, z: 0 }, machines: () => [m], machineById: () => m });
  book.operations();
  book.draw(c);
  expect(buttons.has("locate:32")).toBe(true);
  book.click("plan:motor:120", c);
  const planner = book.current!.planner!;
  book.draw(c);
  const rows = planner.graph.steps;
  const parent = rows.findIndex((s) => s.inputs.some(([p]) => rows.findIndex((r) => r.product === p) > 7));
  book.click(`step:${parent}`, c);
  buttons.clear();
  book.draw(c);
  const child = rows.findIndex((s, i) => i > 7 && rows[parent].inputs.some(([p]) => p === s.product));
  expect(buttons.has(`step:${child}`)).toBe(true);
  book.click(`step:${child}`, c);
  expect(planner.selected.product).toBe(rows[child].product);
  expect(planner.list.first).toBeGreaterThan(0);
  book.click("step:0", c);
  expect(planner.list.first).toBe(0);
  book.click("back", c);
  book.click("locate:32", c);
  expect(c.map.targetId).toBe(32);
  expect(c.sel.page).toBe("map");
});
