import { expect, test } from "bun:test";
import { GravitySystem } from "../../../src/server/gravity/GravitySystem";
import { wantsPower } from "../../../src/server/machines/consumers";
import type { StructureState } from "../../../src/shared/data/structures";
import { levitating } from "../../../src/shared/gravity/deeds";
import { ANCHOR, heldDecks, NO_ANCHOR } from "../../../src/shared/gravity/levitation";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";

const deck = (id: number, x: number, z = 0): StructureState => ({ id, type: "grav_foundation", x, y: 20, z, rot: 0 });
const anchor = (id: number, x: number, working = true) => ({ id, type: "grav_anchor" as const, x, z: 0, working });

test("each working anchor holds the 24 nearest floating decks within 48 m, and no deck twice", () => {
  const row = Array.from({ length: 30 }, (_, i) => deck(i + 1, (i % 6) * 8, Math.floor(i / 6) * 8));
  expect(heldDecks(row, [])).toEqual(new Set());
  expect(heldDecks(row, [anchor(100, 0, false)]).size).toBe(0); // an anchor without power holds nothing
  const one = heldDecks(row, [anchor(100, 0)]);
  expect(one.size).toBe(ANCHOR.PIECES);
  expect([one.has(1), one.has(2), one.has(30)]).toEqual([true, true, false]); // the far corner is left out
  expect(heldDecks(row, [anchor(100, 0), anchor(101, 40)]).size).toBe(30); // a second anchor takes the rest
  expect(heldDecks([deck(1, ANCHOR.RANGE + 1)], [anchor(100, 0)]).size).toBe(0);
  expect(heldDecks([{ ...deck(1, 4), type: "foundation" }], [anchor(100, 0)]).size).toBe(0); // only floating ones count
});

/** A rig with a working anchor by the player and floating pieces in the inventory. */
function site() {
  const rig = buildRig({ grav_foundation: 40, energy_rail: 4, wall: 2, storage: 1, assembler: 1, foundation: 2 });
  const { build, p, sent } = rig;
  const hold = build.machines.add("grav_anchor", -6, -6, 0, 0, null);
  hold.working = true;
  const place = (type: StructureState["type"], x: number, z: number, y = 0, rot = 0) => {
    build.handle(p, { t: "structure", type, x, y, z, rot });
    return sent.at(-1) as { t: string; ok: boolean; reason?: string };
  };
  const pieces = () => build.structures.list();
  const gravity = new GravitySystem(
    () => build.machines,
    () => build.structures.all.values(),
  );
  return { ...rig, hold, place, pieces, gravity };
}

test("a floating deck needs a powered anchor in reach; alone it floats 12 m up, beside another it keeps its level", () => {
  const { build, p, hold, place, pieces } = site();
  hold.working = false;
  expect(place("grav_foundation", 6, 6)).toEqual({ t: "structured", ok: false, reason: NO_ANCHOR() });
  expect([pieces().length, p.inventory.grav_foundation]).toEqual([0, 40]);
  hold.working = true;
  expect(place("grav_foundation", 6, 6).ok).toBeTrue();
  const first = pieces()[0]!;
  const ground = new WorldGen(5).height(first.x, first.z);
  expect(first.y - ground).toBeGreaterThan(ANCHOR.ALTITUDE - 4); // high over whatever lies below, footings and all
  expect(first.y - ground).toBeLessThan(ANCHOR.ALTITUDE + 8);
  expect(place("grav_foundation", first.x + 8, first.z, first.y).ok).toBeTrue();
  expect(pieces()[1]).toMatchObject({ x: first.x + 8, y: first.y, z: first.z });
  // Everything that goes on a slab goes on this one: a rail and a wall on its edges, machines on top.
  expect(place("energy_rail", first.x - 4, first.z, first.y).ok).toBeTrue();
  expect(place("wall", first.x, first.z - 4, first.y).ok).toBeTrue();
  expect(pieces().map((s) => [s.type, s.y])).toEqual([
    ["grav_foundation", first.y],
    ["grav_foundation", first.y],
    ["energy_rail", first.y],
    ["wall", first.y],
  ]);
  build.handle(p, { t: "build", item: "storage", x: first.x, z: first.z, rot: 0, y: first.y });
  expect([...build.machines.all.values()].find((m) => m.type === "storage")).toMatchObject({ y: first.y });
  // No floor grows from a rail: it holds nothing up.
  const before = pieces().length;
  place("foundation", first.x - 8, first.z, first.y + 4);
  expect(
    pieces()
      .slice(before)
      .every((s) => Math.abs(s.y - first.y) < 0.01 || s.y < first.y),
  ).toBeTrue();
});

test("without power the platform locks in place: nothing falls, machines on it pause, and all of it comes back", () => {
  const { build, p, hold, place, pieces, gravity } = site();
  for (const [x, z] of [
    [6, 6],
    [14, 6],
    [6, 14],
    [14, 14],
  ] as const)
    expect(place("grav_foundation", x, z, 100).ok).toBeTrue();
  const y = pieces()[0]!.y;
  build.handle(p, { t: "build", item: "assembler", x: pieces()[0]!.x, z: pieces()[0]!.z, rot: 0, y });
  const maker = [...build.machines.all.values()].find((m) => m.type === "assembler")!;
  Object.assign(maker, { recipe: "steel_beam", input: { ferrite_ingot: 20, coal: 10 } });
  gravity.tick(1);
  expect([maker.adrift, wantsPower(maker)]).toEqual([undefined, true]);
  maker.working = true;
  expect(levitating({ machines: [...build.machines.all.values()], structures: pieces() })).toBeTrue();

  hold.working = false; // the anchor's network went down
  gravity.tick(1);
  expect([maker.adrift, wantsPower(maker)]).toEqual([true, false]);
  expect(
    pieces()
      .filter((s) => s.type === "grav_foundation")
      .map((s) => s.y),
  ).toEqual([y, y, y, y]); // still up there
  expect(maker.input).toEqual({ ferrite_ingot: 20, coal: 10 }); // and nothing was lost
  expect(place("grav_foundation", 22, 6, y).reason).toBe(NO_ANCHOR()); // but it cannot grow
  expect(levitating({ machines: [...build.machines.all.values()], structures: pieces() })).toBeFalse();

  hold.working = true;
  gravity.tick(1);
  expect([maker.adrift, wantsPower(maker)]).toEqual([undefined, true]);
  // Taking the anchor down is the same emergency, not a collapse.
  build.machines.all.delete(hold.id);
  gravity.tick(1);
  expect([maker.adrift, pieces().length]).toEqual([true, 4]);
});
