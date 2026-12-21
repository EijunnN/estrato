import { expect, test } from "bun:test";
import { guidance, phaseTag } from "../../../src/client/campaign/campaignText";
import { cargoPanel } from "../../../src/client/campaign/cargoPanel";
import type { HoloContext } from "../../../src/client/holo/pages/context";
import { activeSeconds, blank, read, record } from "../../../src/client/industry/journal/history";
import { shortcut } from "../../../src/client/operator/coach/route";
import { freshCampaign, phaseDef } from "../../../src/shared/campaign/phases";
import { freshTech, type TechId, techAvailable } from "../../../src/shared/data/tech";
import { specialities } from "../../../src/shared/industry/continuity";

test("campaign continues at the Nexus after each chapter until Dawn", () => {
  const s = freshCampaign();
  s.completed = true;
  for (let n = 4; n < 9; n++) {
    s.phase = n;
    expect(phaseTag(s)).toContain(String(n));
    expect(guidance(s)).toContain(phaseDef({ phase: n + 1 }).name);
  }
  s.phase = 9;
  expect(guidance(s)).toContain("I ·");
  expect(phaseTag(s)).not.toContain("9");
});
test("phase four teaches cooling, freight, petrochemical and launch in order", () => {
  const s = freshCampaign();
  s.phase = 4;
  s.industryPending = true;
  expect(guidance(s, 1)).toContain("1/4");
  s.done.push("fission");
  expect(guidance(s, 1)).toContain("2/4");
  s.done.push("integrated");
  expect(guidance(s, 1)).toContain("2/4");
  expect(guidance(s, 2)).toContain("3/4");
  expect(guidance(s, 3)).toContain("4/4");
});
test("Nexus delivery controls stay below all six cargo chips during active research", () => {
  const s = freshCampaign();
  s.phase = 4;
  const buttons = new Map<string, number>();
  const ui = new Proxy(
    {},
    {
      get: (_, key) =>
        key === "button" ? (id: string, _label: string, _x: number, y: number) => buttons.set(id, y) : () => {},
    },
  );
  const c = { campaign: s, ui, tech: {}, inventory: {}, time: 0 } as unknown as HoloContext;
  cargoPanel(c, 446);
  expect(buttons.get("phase:deliver")!).toBeGreaterThan(buttons.get("phase:deliver:composite")! + 28);
  expect(buttons.get("phase:deliver")! + 40).toBeLessThanOrEqual(650);
});
test("personal journal excludes focus loss, sleep and idle time and bounds history", () => {
  expect(read(null)).toBeUndefined();
  expect(read("{")).toBeUndefined();
  expect(read('{"visits":[]}')).toBeUndefined();
  expect(activeSeconds(80000, 79000, 0, true)).toBe(0);
  expect(activeSeconds(1000, 0, 500, false)).toBe(0);
  expect(activeSeconds(80000, 0, 80000, true)).toBe(0);
  expect(activeSeconds(60500, 59500, 0, true)).toBe(0.5);
  const h = blank();
  record(h, 4, 0, 12, false, true);
  record(h, 5, 12000, 5, true, false);
  expect(h.visits[0]).toMatchObject({ from: 4, to: 5, seconds: 17 });
  record(h, 5, 4000000, 8, true, false);
  expect(h.count).toBe(2);
  expect(h.solo).toBe(12);
  expect(h.coop).toBe(13);
  expect(h.phases[5]).toBe(13);
  for (let i = 0; i < 30; i++) record(h, 6, 5000000 + i, 1, false, true);
  expect(h.visits).toHaveLength(20);
  expect(read(JSON.stringify(h))).toEqual(h);
});

test("specialist shortcuts take the operator through available prerequisites then to the kit", () => {
  for (const item of specialities) {
    const tech = freshTech();
    for (let n = 0; n < 40; n++) {
      const [verb, id] = shortcut(tech, item).action.split(":");
      if (verb === "codex") break;
      expect(techAvailable(tech, id as TechId)).toBe(true);
      tech.unlocked.push(id as TechId);
    }
    expect(tech.unlocked.length).toBeGreaterThan(0);
    expect(shortcut(tech, item).action).toBe(`codex:${item}`);
  }
});
