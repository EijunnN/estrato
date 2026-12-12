import { expect, test } from "bun:test";
import { altLine, capsulePrompt } from "../../../src/client/capsules/capsulePrompt";
import { ALTS } from "../../../src/shared/capsules/alts";
import { freshCapsule } from "../../../src/shared/capsules/capsule";
import type { CapsuleSite } from "../../../src/shared/capsules/sites";

const site = (more: Partial<CapsuleSite>): CapsuleSite => ({
  ...{ id: 3, x: 200, y: 20, z: 0, yaw: 0, biome: "meadow", kind: "both" },
  ...{ parts: { steel_beam: 10, circuit: 6 }, kw: 90, seconds: 8 },
  ...more,
});

test("a closed capsule asks for the parts the player carries first, then for power", () => {
  const s = freshCapsule(3);
  const give = capsulePrompt(site({}), s, { steel_beam: 4 });
  expect(give.send).toEqual({ t: "capsule_give", id: 3 });
  expect(give.prompt.subtitle).toContain("0/10");
  expect(give.prompt.subtitle).toContain("90 kW");
  // Nothing it lacks in the inventory: its socket is next.
  const plug = capsulePrompt(site({}), s, { coal: 9 });
  expect(plug.send).toEqual({ t: "capsule_power", id: 3 });
  expect(plug.prompt.label).toContain("90 kW");
});

test("a capsule being fed only waits; one whose network falls short offers to plug it again", () => {
  const fed = capsulePrompt(
    site({ kind: "power", parts: {} }),
    { ...freshCapsule(3), link: 7, fed: true, charge: 3 },
    {},
  );
  expect(fed.send).toBeUndefined();
  expect(fed.prompt.subtitle).toContain("3/8 s");
  const starved = capsulePrompt(site({ kind: "power", parts: {} }), { ...freshCapsule(3), link: 7 }, {});
  expect(starved.send).toEqual({ t: "capsule_power", id: 3 });
});

test("a parts capsule the player cannot help says what is missing, without an action", () => {
  const o = capsulePrompt(
    site({ kind: "parts", kw: 0, seconds: 0 }),
    { ...freshCapsule(3), given: { steel_beam: 10 } },
    {},
  );
  expect(o.send).toBeUndefined();
  expect(o.prompt.key).toBe("✕");
  expect(o.prompt.subtitle).toBe("Viga 10/10 · Circuito 0/6");
});

test("an open capsule offers its black box, and one already emptied names what it gave", () => {
  const alt = ALTS[0];
  if (!alt) throw new Error("no alternative recipes");
  const open = capsulePrompt(site({}), { ...freshCapsule(3), open: true, offer: [alt.id] }, {});
  expect(open.choose).toBe(true);
  const done = capsulePrompt(site({}), { ...freshCapsule(3), open: true, pick: alt.id }, {});
  expect(done.choose).toBeUndefined();
  expect(done.prompt.label).toContain(alt.name);
  expect(capsulePrompt(site({}), { ...freshCapsule(3), open: true, pick: "core" }, {}).prompt.label).toContain(
    "Núcleo",
  );
});

test("every alternative recipe reads as machine, ingredients, product and time", () => {
  for (const a of ALTS) expect(altLine(a.id)).toMatch(/ · .+ → \d+ .+ · \d+ s$/);
  expect(altLine("steel_refined")).toBe("Refinería · 3 Ferrita + 2 Carbón + 3 L agua → 3 Viga + 1 Escoria · 6 s");
});
