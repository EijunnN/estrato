import { describe, expect, test } from "bun:test";
import { type Action, SLOTS } from "../../src/client/core/Input";
import { type QuickModes, QuickSlots } from "../../src/client/quick/quickSlots";
import { assignSlots, HOTBAR_SIZE, placeMode, pressSlot } from "../../src/client/ui/hotbar/hotbarSlots";
import type { ItemId } from "../../src/shared/data/items";
import type { BeltTier } from "../../src/shared/data/ports";

/** Build modes that only record what was started; stopping clears them all. */
function fakeModes() {
  const log: string[] = [];
  const m = {
    build: {
      item: null as ItemId | null,
      start(item: ItemId) {
        m.build.item = item;
        log.push(`build:${item}`);
      },
    },
    raising: {
      item: null as ItemId | null,
      start(item: ItemId) {
        m.raising.item = item;
        log.push(`raise:${item}`);
      },
    },
    laying: {
      active: false as boolean,
      tier: 1 as BeltTier,
      start(_from: null, _port: null, tier: BeltTier) {
        m.laying.active = true;
        m.laying.tier = tier;
        log.push(`belt:${tier}`);
      },
    },
    piping: {
      active: false as boolean,
      start() {
        m.piping.active = true;
        log.push("pipe");
      },
    },
    wire: {
      active: false as boolean,
      start() {
        m.wire.active = true;
        log.push("wire");
      },
    },
    railway: {
      mode: {
        active: false as boolean,
        start() {
          m.railway.mode.active = true;
          log.push("rail");
        },
      },
    },
  } satisfies QuickModes;
  const stop = () => {
    const was = !!(
      m.build.item ||
      m.raising.item ||
      m.laying.active ||
      m.piping.active ||
      m.wire.active ||
      m.railway.mode.active
    );
    m.build.item = m.raising.item = null;
    m.laying.active = m.piping.active = m.wire.active = m.railway.mode.active = false;
    if (was) log.push("stop");
    return was;
  };
  return { m, stop, log };
}
const key = (n: number) => ({ pressed: (a: Action) => a === SLOTS[n - 1] });
const none = { pressed: () => false };

describe("quick bar slots", () => {
  test("placeable items come first and keep their slot while held", () => {
    const first = assignSlots([], { ferrite_ore: 50, belt: 10, power_cell: 4, foundation: 3 });
    expect(first).toEqual(["belt", "foundation", "power_cell", "ferrite_ore", null, null, null, null]);
    // The belts run out and a drone port arrives: it fills the freed slot, the others stay put.
    const next = assignSlots(first, { ferrite_ore: 50, power_cell: 4, foundation: 3, drone_port: 1 });
    expect(next).toEqual(["drone_port", "foundation", "power_cell", "ferrite_ore", null, null, null, null]);
    expect(next).toHaveLength(HOTBAR_SIZE);
  });

  test("never more than eight slots", () => {
    const inv = { belt: 1, belt2: 1, pipe: 1, cable: 1, smelter: 1, wall: 1, drone: 1, coal: 1, logs: 1, circuit: 1 };
    expect(assignSlots([], inv).every((s) => s !== null)).toBe(true);
    expect(assignSlots([], inv)).toHaveLength(HOTBAR_SIZE);
  });

  test("what each kind of item does from the bar", () => {
    expect([
      placeMode("extractor"),
      placeMode("foundation"),
      placeMode("belt2"),
      placeMode("pipe"),
      placeMode("cable"),
    ]).toEqual(["machine", "structure", "belt", "pipe", "wire"]);
    expect([placeMode("ferrite_ore"), placeMode("power_cell"), placeMode("jetpack")]).toEqual([null, null, null]);
    const slots = assignSlots([], { belt2: 5, coal: 3 });
    expect(pressSlot(slots, 0, null)).toEqual({ t: "place", item: "belt2" });
    expect(pressSlot(slots, 1, null)).toEqual({ t: "select", item: "coal" });
    expect(pressSlot(slots, 0, "belt2")).toEqual({ t: "clear" });
    expect(pressSlot(slots, 7, null)).toBeNull();
  });
});

describe("keys 1–8", () => {
  const inv = { belt: 40, belt2: 20, foundation: 6, smelter: 1, pipe: 9, cable: 30, ferrite_ore: 12, drone: 2 };

  test("a placeable item enters its build mode; the same key again leaves it", () => {
    const { m, stop, log } = fakeModes();
    const bar = new QuickSlots(m, stop);
    bar.update(none, inv);
    const at = (id: ItemId) => bar.slots.indexOf(id) + 1;
    bar.update(key(at("belt2")), inv);
    expect(m.laying).toMatchObject({ active: true, tier: 2 });
    expect(bar.active).toBe("belt2");
    expect(bar.placingItem).toBe("belt2");
    bar.update(key(at("belt2")), inv);
    expect(bar.active).toBeNull();
    bar.update(key(at("smelter")), inv);
    bar.update(key(at("foundation")), inv);
    bar.update(key(at("pipe")), inv);
    bar.update(key(at("cable")), inv);
    bar.update(key(at("belt")), inv);
    expect(log).toEqual([
      "belt:2",
      "stop",
      "build:smelter",
      "stop",
      "raise:foundation",
      "stop",
      "pipe",
      "stop",
      "wire",
      "stop",
      "belt:1",
    ]);
  });

  test("other items are just held, and a right-click cancel (the mode's own) empties the hand", () => {
    const { m, stop } = fakeModes();
    const bar = new QuickSlots(m, stop);
    bar.update(none, inv);
    bar.update(key(bar.slots.indexOf("ferrite_ore") + 1), inv);
    expect(bar.active).toBe("ferrite_ore");
    expect(bar.placingItem).toBeNull();
    bar.update(key(bar.slots.indexOf("smelter") + 1), inv);
    expect(bar.active).toBe("smelter");
    stop(); // right click inside BuildMode
    expect(bar.active).toBeNull();
    // An empty slot puts away what is in hand.
    bar.update(key(bar.slots.indexOf("drone") + 1), inv);
    bar.update(key(HOTBAR_SIZE), { drone: 2 });
    expect(bar.active).toBeNull();
  });

  test("a mode started from the wrist menu lights its slot too", () => {
    const { m, stop } = fakeModes();
    const bar = new QuickSlots(m, stop);
    m.raising.start("foundation");
    bar.update(none, inv);
    expect(bar.active).toBe("foundation");
  });
});

test("rails start laying track from the bar; pressing the key again puts them away", () => {
  const { m, stop, log } = fakeModes();
  const bar = new QuickSlots(m, stop);
  bar.update(none, { rail: 12 });
  const slot = bar.slots.indexOf("rail") + 1;
  bar.update(key(slot), { rail: 12 });
  expect([m.railway.mode.active, bar.active, log]).toEqual([true, "rail", ["rail"]]);
  bar.update(key(slot), { rail: 12 });
  expect([m.railway.mode.active, bar.active]).toEqual([false, null]);
});
