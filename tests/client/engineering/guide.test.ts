import { expect, test } from "bun:test";
import { PowerCoach } from "../../../src/client/control/engineering/PowerCoach";
import { Monitor } from "../../../src/client/control/Monitor";
import { Codex } from "../../../src/client/holo/codex/navigation";
import { guidePage } from "../../../src/client/holo/guide/guidePage";
import { FIRST_SELECTION } from "../../../src/client/holo/pages";
import { type HoloContext, previewItem } from "../../../src/client/holo/pages/context";
import { stats } from "../../../src/client/holo/pages/recipeStats";
import { blankMachine } from "../../../src/server/machines/consumers";
import { MACHINES, type MachineType } from "../../../src/shared/data/machines";
import { freshTech } from "../../../src/shared/data/tech";
import { badge, planFor, pumpStats, pumps, sources, supply } from "../../../src/shared/engineering/power";
import { withLocale } from "../../../src/shared/i18n/locale";

test("power comparison covers the surface fleet and distinguishes incoming energy", () => {
  expect(sources.map((m) => m.outputKW)).toEqual([
    120, 240, 360, 720, 1800, 2400, 3000, 3600, 6000, 12000, 12000, 36000, 50000,
  ]);
  for (const m of sources) expect(planFor(m.item)?.output).toBe(m.item);
  expect(badge("beam_receiver")?.text).toContain("RECIBE");
  expect(badge("generator")?.text).toContain("+240 kW");
  expect(badge("extractor")?.text).toContain("90 kW");
  expect(badge("battery")?.tone).toBe("amber");
  expect(supply("geothermal")).toContain("2400");
  expect(supply("thermal")).toContain("150 L/min");
  expect(stats("thermal")[1]?.[1]).toBe("Carbón");
  expect(stats("reactor")[1]?.[1]).toContain("Plutonio");
  withLocale("en", () => expect(badge("pump")?.text).toContain("WATER"));
});
test("water budget at base speed and suggested single pipe", () => {
  expect(pumps.map((p) => pumpStats(p).count)).toEqual([2, 8, 16, 40]);
  for (const id of pumps) {
    const { flow, draw, pipe } = pumpStats(id);
    expect(flow).toBe(MACHINES[id].rate * 60);
    expect(badge(id)?.text).toContain(`−${draw} kW`);
    expect(badge(pipe)?.text).toContain("L/min");
  }
});
test("G → generation → rotating preview → tech or craft, pump installation and tactical guides", () => {
  const c = { sel: { ...FIRST_SELECTION, page: "guide" }, tech: freshTech() } as HoloContext;
  const book = new Codex();
  expect(previewItem(c.sel, c)).toBe("generator");
  book.click(`source:${sources.indexOf(MACHINES.turbine)}`, c);
  expect(previewItem(c.sel, c)).toBe("turbine");
  book.click("research-go:steam", c);
  expect(c.sel.tech).toBe("steam");
  book.click("electricity:reactor", c);
  expect(previewItem(c.sel, c)).toBe("reactor");
  book.click("kit:reactor", c);
  expect(c.sel.recipe).toBe("reactor");
  expect(c.sel.page).toBe("craft");
  book.openCodex("pump");
  book.click("installation", c);
  expect(book.current).toBeUndefined();
  expect(c.sel.need).toBe(1);
  expect(previewItem(c.sel, c)).toBeNull();
  guidePage.click("manual", c);
  expect(c.sel.need).toBeUndefined();
});
test("AURA uses the overloaded circuit only, ignores brief spikes, respects cooldown and research", () => {
  const machine = (id: number, type: MachineType) => ({
    ...blankMachine({ id, type, x: id, z: 0, rot: 0, hue: 0, node: null }),
    powered: true,
    working: true,
  });
  const machines = [
    machine(1, "generator"),
    machine(2, "extractor"),
    machine(3, "extractor"),
    machine(4, "extractor"),
    machine(5, "generator"),
  ];
  const monitor = new Monitor();
  monitor.update(
    1,
    { machines: () => machines, cables: () => [2, 3, 4].map((b) => ({ id: b, a: 1, b, cost: 1 })) },
    0,
    0,
  );
  const coach = new PowerCoach(),
    tech = freshTech(),
    alerts = monitor.alerts;
  expect(coach.check(0, tech, alerts, true)).toBeUndefined();
  expect(coach.check(2, tech, [], true)).toBeUndefined();
  expect(coach.check(3, tech, alerts, true)).toBeUndefined();
  const hint = coach.check(6, tech, alerts, true);
  expect(hint?.headline).toContain("270 kW");
  expect(hint?.headline).toContain("240 kW");
  expect(hint?.action).toContain("generador");
  expect(coach.check(7, tech, [], true)).toBeUndefined();
  tech.unlocked.push("steam");
  expect(coach.check(8, tech, [], true)?.headline).toContain("3 generadores");
  expect(coach.check(21, tech, alerts, true)).toBeUndefined();
  expect(coach.check(50, tech, alerts, true)).toBeUndefined();
  expect(coach.check(127, tech, alerts, true)?.action).toContain("turbina");
});
